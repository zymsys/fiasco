import {randomInt, randomUUID} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {loadLibrary} from './library.js';

export const library = loadLibrary();
const legacyFile = '.local/decks.json';
const legacy = existsSync(legacyFile) ? JSON.parse(readFileSync(legacyFile)) : null;
// Existing installations and saved tables can finish games using their original import.
if (legacy) {
  for (const [name,cards] of Object.entries(legacy.sets)) {
    if (!library.sets.has(name)) library.add({name,type:'playset',cards});
  }
  if (!library.engines.has('Fiasco Engine')) library.add({name:'Fiasco Engine',type:'engine',outcomes:legacy.outcomes,aftermath:legacy.aftermath});
}
const defaultEngine = () => library.engines.has('Fiasco Engine') ? 'Fiasco Engine' : 'Studio Engine';
function roomEngine(g) {
  return g.engineDeck || legacy || library.engines.get(defaultEngine());
}
const signs = ['positive', 'negative'];
export function check(ok, message) { if (!ok) throw new Error(message); }
function shuffle(cards) {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function newRoom() {
  return {phase:'lobby', players:[], edges:[], turn:0, round:1, votes:{}, mode:'', drawn:'', tilt:[], rev:0, paused:false};
}
export function addPlayer(g, rawName) {
  const name = cleanName(rawName);
  check(g.phase === 'lobby' && g.players.length < 5, 'This table has closed seating.');
  check(!g.players.some(p => p.name.toLowerCase() === name.toLowerCase()), 'That name is taken. Pick another.');
  const p = {name, character:'', token:randomUUID(), hand:[], outcomes:[]};
  g.players.push(p);
  return p.token;
}
function cleanName(name) {
  check(typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 40, 'Use a name between 1 and 40 characters.');
  return name.trim();
}
function layouts(n) {
  // A partial layout is legal only if it can lead to a complete table.
  const result = [];
  function fill(row) {
    if (row.length === n) {
      const count = k => row.filter(v => v === k).length;
      if (count('Need') !== (n === 3 ? 1 : 2) || !count('Object') || !count('Location')) return;
      if (row.some((v,i) => v === 'Need' && row[(i+1)%n] === 'Need')) return;
      result.push(row);
    } else for (const k of ['Need','Object','Location']) fill([...row,k]);
  }
  fill([]);
  return result;
}
const patterns = Object.fromEntries([3,4,5].map(n => [n, layouts(n)]));
function canPlace(g, kind, edge) {
  if (!Number.isInteger(edge) || !g.edges[edge]) return false;
  if (g.phase === 'relationships') return kind === 'Relationship' && !g.edges[edge].relationship;
  if (g.phase !== 'details' || g.edges[edge].detail) return false;
  return patterns[g.players.length].some(row => row[edge] === kind && g.edges.every((e,i) => !e.detail || row[i] === e.detail.kind));
}
function stock(g, size) {
  g.piles = Object.fromEntries(signs.map(sign => [sign,shuffle(roomEngine(g).outcomes.filter(c => c.sign === sign)).slice(0,size)]));
}
function next(g) { g.turn = (g.turn + 1) % g.players.length; }
function total(p) { return p.outcomes.reduce((v,c) => v + (c.sign === 'positive' ? c.value : -c.value),0); }
function draw(g, sign) {
  check(signs.includes(sign) && g.piles[sign].length, 'That outcome pile is empty.');
  g.players[g.turn].outcomes.push({...g.piles[sign].pop(), id:randomUUID()});
  g.drawn = sign;
}
function selectEndings(g) {
  const remaining = [...roomEngine(g).aftermath];
  g.endings = g.players.map((p,seat) => {
    const score = total(p);
    const sign = score >= 0 ? 'positive' : 'negative';
    let pool = remaining.filter(c => c.sign === sign && c.min <= Math.abs(score));
    // A zero can use either zero card. If all lower cards are used, reuse zero.
    if (!score) pool = remaining.filter(c => c.min === 0);
    const card = pool.sort((a,b) => b.min - a.min)[0] ?? roomEngine(g).aftermath.find(c => c.min === 0 && c.sign === sign);
    if (remaining.includes(card)) remaining.splice(remaining.indexOf(card),1);
    return {seat, score, text:card.text, rank:card.min};
  }).sort((a,b) => b.rank-a.rank || Math.abs(b.score)-Math.abs(a.score));
}
function tiltOptions(g, sign) {
  const cards = g.players.flatMap(p => p.outcomes).filter(c => c.sign === sign);
  const scores = g.players.map(p => total(p) * (sign === 'positive' ? 1 : -1));
  const best = Math.max(...scores);
  return {cards, seats:scores.flatMap((v,i) => v === best || best <= 0 ? [i] : [])};
}
export function act(g, seat, a) {
  const p = g.players[seat];
  check(p,'Join the table first.');
  if (a.type === 'pause') { g.paused = true; return; }
  if (a.type === 'resume') { check(g.paused,'Already playing.'); g.paused = false; return; }
  check(!g.paused, 'Play is paused.');
  const captain = () => check(seat === 0, 'The first player controls this step.');
  const active = () => check(seat === g.turn, 'It is another player’s turn.');
  const phase = (...names) => check(names.includes(g.phase), 'This step has already changed.');
  switch(a.type) {
    case 'start': {
      phase('lobby'); captain();
      check(g.players.length >= 3 && library.sets.has(a.playset),'Choose a playset and seat 3–5 players.');
      g.playset = a.playset;
      const engine = library.engines.get(a.engine ?? defaultEngine());
      check(engine,'Choose an installed Engine deck.');
      g.engineDeck = engine;
      shuffle(library.sets.get(a.playset).cards).forEach((c,i) => g.players[i%g.players.length].hand.push(c));
      g.edges = g.players.map(() => ({}));
      stock(g, 2 * g.players.length);
      g.phase = 'relationships'; break;
    }
    case 'pass':
      phase('relationships','details'); active(); next(g); break;
    case 'place': {
      phase('relationships','details'); active();
      const card = p.hand.find(c => c.id === a.card);
      check(card && canPlace(g,card.kind,a.edge),'Choose an available pair for this card.');
      const key = g.phase === 'relationships' ? 'relationship':'detail';
      g.edges[a.edge][key] = card;
      p.hand.splice(p.hand.indexOf(card),1);
      next(g);
      if (g.edges.every(e => e[key])) g.phase = key === 'relationship' ? 'details' : 'characters';
      break;
    }
    case 'name': phase('characters'); p.character = cleanName(a.name); break;
    case 'scenes':
      phase('characters'); captain(); check(g.players.every(x => x.character),'Everyone needs a character name.');
      g.turn = 0; g.phase = 'scene'; break;
    case 'mode':
      phase('scene'); active(); check(!g.mode && ['Establish','Resolve'].includes(a.mode),'Choose how to play your scene.');
      g.mode = a.mode; break;
    case 'outcome':
      phase('scene'); check(g.mode && !g.drawn,'This scene is not awaiting an outcome.');
      check(signs.includes(a.sign) && g.piles[a.sign].length,'Choose an available outcome.');
      if (g.mode === 'Resolve') { active(); draw(g,a.sign); }
      else {
        check(seat !== g.turn,'The other players decide this outcome.');
        g.votes[seat] = a.sign;
        const votes = Object.values(g.votes);
        if (votes.length === g.players.length - 1) {
          const positive = votes.filter(v => v === 'positive').length;
          if (positive * 2 !== votes.length) draw(g,positive * 2 > votes.length ? 'positive':'negative');
        }
      }
      break;
    case 'cut':
      phase('scene'); active(); check(g.drawn,'Draw an outcome before ending the scene.');
      g.mode = ''; g.drawn = ''; g.votes = {}; next(g);
      if (g.turn === 0) g.phase = 'break';
      break;
    case 'skipToTilt':
      phase('break'); captain();
      check(g.round === 1, 'Round 2 can only be skipped after round 1.');
      g.round = 3; g.phase = 'tilt'; break;
    case 'continue':
      phase('break'); captain();
      g.round++;
      if (g.round > 4 && !g.piles.positive.length && !g.piles.negative.length) stock(g,g.players.length);
      g.phase = g.round === 3 ? 'tilt':'scene'; break;
    case 'tilt': {
      phase('tilt'); check(signs.includes(a.sign) && !g.tilt.some(c => c.sign === a.sign),'Choose an open Tilt.');
      const {cards,seats} = tiltOptions(g,a.sign);
      const card = cards.find(c => c.id === a.card);
      check(seats.includes(seat) && card,'One of the indicated players must choose a revealed card.');
      g.tilt.push(card);
      if (signs.every(sign => g.tilt.some(c => c.sign === sign) || !tiltOptions(g,sign).cards.length)) g.phase = 'scene';
      break;
    }
    case 'finish':
      phase('break'); captain(); g.phase = 'judgment'; g.turn = 0; break;
    case 'judge':
      phase('judgment'); active();
      if (a.card) {
        const card = p.outcomes.find(c => c.id === a.card);
        check(card && !g.tilt.some(c => c.id === card.id) && Number.isInteger(a.to) && g.players[a.to] && a.to !== seat,'Choose a facedown card and another player.');
        p.outcomes.splice(p.outcomes.indexOf(card),1);
        g.players[a.to].outcomes.push(card);
      }
      next(g);
      if (g.turn === 0) { selectEndings(g); g.phase = 'epilogue'; }
      break;
    default: throw new Error('Unknown action.');
  }
}
export function view(g, seat) {
  const {phase,turn,round,mode,drawn,tilt,edges,paused,rev,playset,endings} = g;
  const p = g.players[seat];
  const ballots = Object.values(g.votes);
  return {phase,turn,round,mode,drawn,tilt,edges,paused,rev,playset,endings,seat,playsets:[...library.sets.keys()],engines:[...library.engines.keys()],defaultEngine:defaultEngine(),
    players:g.players.map(({name,character}) => ({name,character})),
    hand:p?.hand.map(c => {
      // A saved hand may predate the playset's card-back import.
      const backName = c.backName || (phase === 'characters' && library.sets.get(playset)?.cards.find(
        card => card.id === c.id && card.kind === c.kind && card.text === c.text
      )?.backName);
      return {...c,...(backName ? {backName} : {}),pairs:edges.flatMap((_,i) => canPlace(g,c.kind,i) ? [i]:[])};
    }),
    owned:p?.outcomes.map(c => ({id:c.id, sign:c.sign, shown:tilt.some(t => t.id === c.id)})),
    available:signs.filter(s => g.piles?.[s].length),
    voted:ballots.length, myVote:g.votes[seat], tied:!drawn && ballots.length > 0 && ballots.length === g.players.length - 1,
    choices:phase === 'tilt' ? signs.filter(s => !tilt.some(c => c.sign === s)).map(sign => ({sign,...tiltOptions(g,sign)})).filter(o => o.cards.length) : []};
}
