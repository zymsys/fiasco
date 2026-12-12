import {newRoom, addPlayer, act, view, check, finished, reseat, randomHex} from './game.js';
import {tableId} from './relay.js';

const claimLife = 15*60*1000;

// The host screen keeps every table. Phones reach it through `request`, and the screen itself through `host*` methods.
export class Tables {
  constructor({load = () => ({}), save = () => {}, now = Date.now} = {}) {
    this.load = load; this.save = save; this.now = now;
    this.tables = load() ?? {};
    // One-use rejoin codes stay in memory. Closing the shared screen cancels any that were not used.
    this.claims = new Map();
  }
  async create({encrypt = true} = {}) {
    const secret = randomHex(32);
    const id = await tableId(secret);
    const key = encrypt ? await newKey() : '';
    this.store(id,{secret,key,game:newRoom()});
    return id;
  }
  // Another shared screen in the same browser may have saved its own table since this one loaded, so merge with storage.
  // Tables untouched for 90 days are dropped.
  store(id,table) {
    table.touched = this.now();
    const all = {...this.load(),[id]:table};
    for (const [key,t] of Object.entries(all)) if (t.touched < this.now()-90*24*60*60*1000) delete all[key];
    this.save(all);
    this.tables = all;
  }
  // Rereads storage, for a list that includes tables saved by other windows.
  refresh() { this.tables = this.load() ?? {}; }
  get(id) {
    check(Object.hasOwn(this.tables,id),'Table not found. Scan the code on the shared screen again.');
    return this.tables[id];
  }
  list() {
    return Object.entries(this.tables).filter(([,t]) => t.game.players.length && !finished(t.game))
      .sort(([,a],[,b]) => b.touched-a.touched).slice(0,8)
      .map(([id,t]) => ({id,phase:t.game.phase,round:t.game.round,playset:t.game.playset,players:t.game.players.map(p => p.name)}));
  }
  hostView(id) { return view(this.get(id).game,-1); }
  // The shared screen makes a one-use rejoin code for a seat. Anyone with it can take the seat, so it expires.
  hostSeatCode(id,seat) {
    const {game} = this.get(id);
    const player = game.players[seat];
    check(player && game.phase !== 'lobby','Choose a seated player.');
    for (const [code,claim] of this.claims) if (claim.expires < this.now()) this.claims.delete(code);
    const code = randomHex(16);
    this.claims.set(code,{id,token:player.token,expires:this.now()+claimLife});
    return {name:player.name,code};
  }
  // A phone's request. Returns the reply and whether the table changed.
  request(id,{route,action,token}) {
    const table = this.get(id), room = table.game;
    const seat = typeof token === 'string' && token ? room.players.findIndex(p => p.token === token) : -1;
    if (route === 'state') return {reply:view(room,seat),changed:false};
    check(action && typeof action === 'object','Send an action.');
    const updated = structuredClone(room);
    let reply = {ok:true};
    if (route === 'claim') {
      const claim = this.claims.get(action.code);
      const who = claim?.id === id && claim.expires > this.now() ? room.players.findIndex(p => p.token === claim.token) : -1;
      check(who >= 0,'That rejoin link has expired. Ask the host for a new one.');
      this.claims.delete(action.code);
      reply = {token:reseat(updated,who)};
    } else if (route === 'join') {
      reply = {token:addPlayer(updated,action.name)};
    } else if (route === 'act') {
      // Independent phones may vote in the same scene or name their characters together.
      const sameVote = action.type === 'outcome' && room.phase === 'scene' && room.mode === 'Establish'
        && room.round === action.round && room.turn === action.turn && !room.drawn;
      const naming = action.type === 'name' && room.phase === 'characters';
      // Everyone shows playsets, checks in, writes tone lines and chooses what happens next at the same time.
      // Each of these says what it agrees to, so it needn't be refused when someone else got in first.
      const together = ['show','ready','tone','untone','next'].includes(action.type);
      check(room.rev === action.rev || sameVote || naming || together || action.type === 'pause','The table has changed. Check the screen and try again.');
      act(updated,seat,action);
    } else throw Error('Unknown request.');
    updated.rev++;
    this.store(id,{...table,game:updated});
    return {reply,changed:true};
  }
  // What each connected phone should see now.
  viewFor(id,token) {
    const room = this.get(id).game;
    return view(room,token ? room.players.findIndex(p => p.token === token) : -1);
  }
}

async function newKey() {
  const key = await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
  return base64url(new Uint8Array(await crypto.subtle.exportKey('raw',key)));
}
export const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
