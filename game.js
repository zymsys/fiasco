import {library} from './library.js';

export {library};
// Random values come from Web Crypto, which runs the same on the host screen and in Node.
function randomInt(n) {
  const limit = 2**32 - 2**32 % n, value = new Uint32Array(1);
  do crypto.getRandomValues(value); while (value[0] >= limit);
  return value[0] % n;
}
export function randomHex(bytes) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2,'0')).join('');
}
const randomUUID = () => randomHex(16);
const defaultEngine = () => 'Bad Plan Engine';
const roomEngine = g => g.engineDeck || library.engines.get(defaultEngine());
const signs = ['positive', 'negative'];
// Classic plays the card edition as printed. Bad Plan rules aim each Tilt at a pair, add a Need for Act Two, and keep the table's limits on screen.
const ruleSets = ['classic', 'badplan'];
const badPlan = g => g.rules === 'badplan';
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
  return {phase:'lobby', players:[], edges:[], turn:0, round:1, votes:{}, mode:'', drawn:'', tilt:[], rev:0, paused:false, events:[], undo:[]};
}
export function addPlayer(g, rawName) {
  const name = cleanName(rawName);
  check(g.phase === 'lobby' && g.players.length < 5, 'This table has closed seating.');
  check(!g.players.some(p => p.name.toLowerCase() === name.toLowerCase()), 'That name is taken. Pick another.');
  const p = {name, character:'', token:randomUUID(), hand:[], outcomes:[]};
  g.players.push(p);
  say(g, name+' joined the table.');
  return p.token;
}
// A host-issued rejoin link moves a seat to a new device and signs the old one out.
export function reseat(g, seat) {
  const p = g.players[seat];
  check(p,'That seat is no longer at the table.');
  p.token = randomUUID();
  say(g, p.name+' rejoined the table.');
  return p.token;
}
// Public announcements. Screens show the latest one and read new ones aloud.
function say(g, text) {
  const n = (g.events?.at(-1)?.n ?? 0) + 1;
  g.events = [...(g.events ?? []).slice(-11), {n, text}];
  return text;
}
const cast = (g, seat) => { const p = g.players[seat]; return p.character ? p.character+' ('+p.name+')' : p.name; };
const duo = (g, edge) => cast(g,edge)+' and '+cast(g,(edge+1)%g.players.length);
const actName = g => g.round > 2 ? 'Act Two' : 'Act One';
const revealed = g => g.shown ?? g.endings?.length ?? 0;
export const finished = g => g.phase === 'epilogue' && revealed(g) >= g.endings.length;
const undoable = ['start','place','pass','scenes','mode','outcome','cut','skipToTilt','continue','tilt','need','finish','judge','reveal'];
function snapshot(g) {
  const {undo, engineDeck, events, ...rest} = g;
  return structuredClone(rest);
}
function rewind(g) {
  const {label, state} = g.undo.at(-1);
  const keep = {rev:g.rev, paused:g.paused, events:g.events, undo:g.undo.slice(0,-1), ...(state.phase === 'lobby' ? {} : {engineDeck:g.engineDeck})};
  // Seats keep their current devices, even if one rejoined after the snapshot.
  state.players.forEach((p,i) => { p.token = g.players[i].token; });
  for (const key of Object.keys(g)) delete g[key];
  Object.assign(g, state, keep);
  say(g, 'The host rewound one step: '+label);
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
  return say(g, cast(g,g.turn)+' takes a '+sign+' outcome. Play out how the scene ends '+(sign === 'positive' ? 'well' : 'badly')+' for them.');
}
function selectEndings(g) {
  const remaining = [...roomEngine(g).aftermath];
  // The biggest totals, positive or negative, claim their endings first, so a higher total never gets a worse ending.
  const order = g.players.map((p,seat) => ({seat,score:total(p)})).sort((a,b) => Math.abs(b.score)-Math.abs(a.score) || a.seat-b.seat);
  g.endings = order.map(({seat,score}) => {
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
// Under Bad Plan rules, the character in the most trouble, whose total is closest to zero, adds one of three leftover Needs for Act Two.
function needOptions(g) {
  const scores = g.players.map(p => Math.abs(total(p)));
  const least = Math.min(...scores);
  return {cards:g.needOffer ?? [], seats:scores.flatMap((v,i) => v === least ? [i] : [])};
}
function offerNeeds(g) {
  if (!badPlan(g) || g.needOffer) return;
  g.needOffer = shuffle(g.players.flatMap(p => p.hand.filter(c => c.kind === 'Need'))).slice(0,3);
}
const tiltDone = g => signs.every(sign => g.tilt.some(c => c.sign === sign) || !tiltOptions(g,sign).cards.length) &&
  (!badPlan(g) || g.extraNeed || !needOptions(g).cards.length);
const startActTwo = g => { g.phase = 'scene'; return ' Act Two begins with '+cast(g,g.turn)+'.'; };
const validEdge = (g, edge) => Number.isInteger(edge) && !!g.edges[edge];
export function act(g, seat, a) {
  const p = g.players[seat];
  check(p,'Join the table first.');
  // Let’s Not stays anonymous: nobody has to explain why they called it.
  if (a.type === 'pause') { if (!g.paused) say(g,'Someone called Let’s Not. Play is paused.'); g.paused = true; return; }
  if (a.type === 'resume') { check(g.paused,'Already playing.'); g.paused = false; say(g,'Play resumes.'); return; }
  const captain = () => check(seat === 0, 'The first player controls this step.');
  // The host can rewind during a pause, so a Let’s Not can take back what the app recorded.
  if (a.type === 'undo') { captain(); check(g.undo?.length,'There is nothing to undo.'); rewind(g); return; }
  check(!g.paused, 'Play is paused.');
  const active = () => check(seat === g.turn, 'It is another player’s turn.');
  const phase = (...names) => check(names.includes(g.phase), 'This step has already changed.');
  let before = undoable.includes(a.type) ? snapshot(g) : null;
  let label = '';
  switch(a.type) {
    case 'remove': {
      phase('lobby');
      check(Number.isInteger(a.who) && g.players[a.who] && (seat === 0 || a.who === seat),'Only the host can remove another player.');
      say(g, g.players[a.who].name+' left the table.');
      g.players.splice(a.who,1); break;
    }
    case 'move': {
      // The host keeps the first seat. Any circle can be reached by reordering the rest.
      phase('lobby'); captain();
      const to = a.who + a.by;
      check(Number.isInteger(a.who) && [1,-1].includes(a.by) && a.who >= 1 && to >= 1 && g.players[a.who] && g.players[to],'That player cannot move further.');
      [g.players[a.who], g.players[to]] = [g.players[to], g.players[a.who]];
      say(g, 'Seating order: '+g.players.map(x => x.name).join(', ')+'.'); break;
    }
    case 'start': {
      phase('lobby'); captain();
      check(g.players.length >= 3 && library.sets.has(a.playset),'Choose a playset and seat 3–5 players.');
      g.playset = a.playset;
      g.rules = ruleSets.includes(a.rules) ? a.rules : 'classic';
      const limits = typeof a.limits === 'string' ? a.limits.trim() : '';
      check(limits.length <= 200,'Keep the limits under 200 characters.');
      if (badPlan(g) && limits) g.limits = limits;
      const engine = library.engines.get(a.engine ?? defaultEngine());
      check(engine,'Choose an installed Engine deck.');
      g.engineDeck = engine;
      shuffle(library.sets.get(a.playset).cards).forEach((c,i) => g.players[i%g.players.length].hand.push(c));
      g.edges = g.players.map(() => ({}));
      stock(g, 2 * g.players.length);
      g.phase = 'relationships';
      label = say(g, p.name+' dealt '+a.playset+'. '+g.players[g.turn].name+' places the first relationship.'); break;
    }
    case 'pass':
      phase('relationships','details'); active(); next(g);
      label = say(g, p.name+' passed. '+g.players[g.turn].name+' is up.'); break;
    case 'place': {
      phase('relationships','details'); active();
      const card = p.hand.find(c => c.id === a.card);
      check(card && canPlace(g,card.kind,a.edge),'Choose an available pair for this card.');
      const key = g.phase === 'relationships' ? 'relationship':'detail';
      g.edges[a.edge][key] = card;
      p.hand.splice(p.hand.indexOf(card),1);
      next(g);
      label = p.name+' gave '+duo(g,a.edge)+' the '+card.kind.toLowerCase()+' “'+card.text+'”.';
      if (g.edges.every(e => e[key])) g.phase = key === 'relationship' ? 'details' : 'characters';
      say(g, label+(g.phase === 'characters' ? ' The table is set. Name your characters.' : ' '+g.players[g.turn].name+' is up.'));
      break;
    }
    case 'name':
      phase('characters'); p.character = cleanName(a.name);
      say(g, p.name+' will play '+p.character+'.'); break;
    case 'scenes':
      phase('characters'); captain(); check(g.players.every(x => x.character),'Everyone needs a character name.');
      g.turn = 0; g.phase = 'scene';
      label = say(g, 'Act One begins with '+cast(g,0)+'.'); break;
    case 'mode':
      phase('scene'); active(); check(!g.mode && ['Establish','Resolve'].includes(a.mode),'Choose how to play your scene.');
      g.mode = a.mode;
      label = say(g, cast(g,seat)+' chose to '+a.mode+'. '+(a.mode === 'Establish' ? 'Everyone else decides the outcome.' : 'Everyone else sets the scene.')); break;
    case 'outcome':
      phase('scene'); check(g.mode && !g.drawn,'This scene is not awaiting an outcome.');
      check(signs.includes(a.sign) && g.piles[a.sign].length,'Choose an available outcome.');
      if (g.mode === 'Resolve') { active(); label = draw(g,a.sign); }
      else {
        check(seat !== g.turn,'The other players decide this outcome.');
        const earlier = g.votes[seat];
        if (earlier === a.sign) { before = null; break; }
        g.votes[seat] = a.sign;
        const votes = Object.values(g.votes);
        const complete = votes.length === g.players.length - 1;
        // The others decide together, so nothing is drawn until they all agree. Anyone may give way.
        if (complete && votes.every(v => v === a.sign)) label = draw(g,a.sign);
        else label = say(g, p.name+(earlier ? ' changed their choice.' : ' has chosen.')+(complete ? ' The group is split. Talk it over until everyone agrees.' : ''));
      }
      break;
    case 'cut':
      phase('scene'); active(); check(g.drawn,'Draw an outcome before ending the scene.');
      g.mode = ''; g.drawn = ''; g.votes = {}; next(g);
      if (g.turn === 0) g.phase = 'break';
      label = say(g, 'Cut! '+(g.phase === 'break' ? 'The round is complete.' : cast(g,g.turn)+' is up next.'));
      break;
    case 'skipToTilt':
      phase('break'); captain();
      check(g.round === 1, 'Round 2 can only be skipped after round 1.');
      g.round = 3; g.phase = 'tilt'; offerNeeds(g);
      label = say(g, 'Act One is over. Time for the Tilt.'); break;
    case 'continue':
      phase('break'); captain();
      g.round++;
      if (g.round > 4 && !g.piles.positive.length && !g.piles.negative.length) stock(g,g.players.length);
      g.phase = g.round === 3 ? 'tilt':'scene';
      if (g.phase === 'tilt') offerNeeds(g);
      label = say(g, g.phase === 'tilt' ? 'Act One is over. Time for the Tilt.' : actName(g)+' continues with '+cast(g,0)+'.'); break;
    case 'tilt': {
      phase('tilt'); check(signs.includes(a.sign) && !g.tilt.some(c => c.sign === a.sign),'Choose an open Tilt.');
      const {cards,seats} = tiltOptions(g,a.sign);
      const card = cards.find(c => c.id === a.card);
      check(seats.includes(seat) && card,'One of the indicated players must choose a revealed card.');
      if (badPlan(g)) check(validEdge(g,a.edge),'Choose the pair this twist hits.');
      g.tilt.push(badPlan(g) ? {...card, edge:a.edge} : card);
      label = cast(g,seat)+' chose a Tilt: “'+card.text+'”'+(badPlan(g) ? ' It hits '+duo(g,a.edge)+'.' : '.');
      say(g, label+(tiltDone(g) ? startActTwo(g) : ''));
      break;
    }
    case 'need': {
      phase('tilt'); check(badPlan(g) && !g.extraNeed,'There is no Need to add.');
      const {cards,seats} = needOptions(g);
      const card = cards.find(c => c.id === a.card);
      check(seats.includes(seat) && card && validEdge(g,a.edge),'The character closest to zero chooses one of the offered Needs and a pair.');
      g.extraNeed = {...card, edge:a.edge};
      for (const p of g.players) p.hand = p.hand.filter(c => c.id !== card.id);
      label = cast(g,seat)+' added a Need for Act Two: '+duo(g,a.edge)+' now share “'+card.text+'”.';
      say(g, label+(tiltDone(g) ? startActTwo(g) : ''));
      break;
    }
    case 'finish':
      phase('break'); captain(); g.phase = 'judgment'; g.turn = 0;
      label = say(g, 'The Aftermath begins with Judgment. '+cast(g,0)+' goes first.'); break;
    case 'judge':
      phase('judgment'); active();
      if (a.card) {
        const card = p.outcomes.find(c => c.id === a.card);
        check(card && !g.tilt.some(c => c.id === card.id) && Number.isInteger(a.to) && g.players[a.to] && a.to !== seat,'Choose a facedown card and another player.');
        p.outcomes.splice(p.outcomes.indexOf(card),1);
        g.players[a.to].outcomes.push(card);
        label = cast(g,seat)+' gave a '+card.sign+' outcome to '+cast(g,a.to)+'.';
      } else label = cast(g,seat)+' kept their cards.';
      next(g);
      if (g.turn === 0) { selectEndings(g); g.shown = 0; g.phase = 'epilogue'; }
      say(g, label+(g.phase === 'epilogue' ? ' Judgment is over. '+cast(g,g.endings[0].seat)+' reveals the first ending.' : ''));
      break;
    case 'reveal': {
      phase('epilogue');
      const ending = g.endings[revealed(g)];
      check(ending,'Every ending has been revealed.');
      check(seat === ending.seat || seat === 0,'The next ending belongs to another player.');
      g.shown = revealed(g) + 1;
      label = say(g, cast(g,ending.seat)+'’s ending: '+ending.text+(finished(g) ? ' That’s the last one. Roll credits.' : ''));
      break;
    }
    default: throw new Error('Unknown action.');
  }
  if (before) g.undo = [...(g.undo ?? []).slice(-9), {label, state:before}];
}
export function view(g, seat) {
  const {phase,turn,round,mode,drawn,tilt,edges,paused,rev,playset} = g;
  const p = g.players[seat];
  const ballots = Object.values(g.votes);
  const shown = revealed(g);
  const count = (cards, sign) => cards.filter(c => c.sign === sign).length;
  const engine = roomEngine(g);
  return {phase,turn,round,mode,drawn,tilt,edges,paused,rev,playset,seat,rules:g.rules ?? 'classic',limits:g.limits ?? '',extraNeed:g.extraNeed ?? null,playsets:[...library.sets.keys()],engines:[...library.engines.keys()],defaultEngine:defaultEngine(),
    // Endings stay sealed until their turn. The order itself is public.
    endings:g.endings?.map((e,i) => i < shown ? e : {seat:e.seat}), shown, done:finished(g),
    // As at a real table, everyone can see how many outcomes of each kind a player holds, but not their values.
    players:g.players.map(({name,character,outcomes}) => ({name,character,positive:count(outcomes,'positive'),negative:count(outcomes,'negative')})),
    piles:Object.fromEntries(signs.map(s => [s,g.piles?.[s].length ?? 0])),
    waiting:phase === 'scene' && mode === 'Establish' && !drawn ? g.players.flatMap((_,i) => i === turn || g.votes[i] ? [] : [i]) : [],
    events:(g.events ?? []).slice(-6),
    undo:seat === 0 ? g.undo?.at(-1)?.label ?? '' : '',
    hand:p?.hand.map(c => {
      // A saved hand may predate the playset's card-back import.
      const backName = c.backName || (phase === 'characters' && library.sets.get(playset)?.cards.find(
        card => card.id === c.id && card.kind === c.kind && card.text === c.text
      )?.backName);
      return {...c,...(backName ? {backName} : {}),pairs:edges.flatMap((_,i) => canPlace(g,c.kind,i) ? [i]:[])};
    }),
    owned:p?.outcomes.map(c => ({id:c.id, sign:c.sign, shown:tilt.some(t => t.id === c.id)})),
    available:signs.filter(s => g.piles?.[s].length),
    voted:ballots.length, myVote:g.votes[seat],
    // Choices stay private until everyone has one. A split is then shown so the group can talk it over.
    split:!drawn && ballots.length > 0 && ballots.length === g.players.length - 1 ? Object.fromEntries(signs.map(s => [s,g.players.flatMap((_,i) => g.votes[i] === s ? [i] : [])])) : null,
    // Kickers are a playset’s suggested opening Scenes, offered until the first Scene’s outcome is being decided.
    // A playset's description sets the scene while the table is being built.
    // Bad Plan rules keep it, and the tone it sets, on screen all game.
    about:['relationships','details','characters'].includes(phase) || badPlan(g) && phase !== 'lobby' ? library.sets.get(playset)?.description ?? [] : [],
    engineAbout:['relationships','details','characters'].includes(phase) ? engine?.description ?? [] : [],
    engineName:phase === 'lobby' ? '' : engine?.name ?? '',
    // A playset's colors, poster and backdrop dress the shared screen once it is dealt. The lobby lists every poster for the deck picker.
    look:phase === 'lobby' ? null : library.sets.get(playset)?.look ?? null,
    posters:phase === 'lobby' ? Object.fromEntries([...library.sets].flatMap(([name,deck]) => deck.look?.poster ? [[name,{src:deck.look.poster,text:deck.look.text ?? '',background:deck.look.background ?? ''}]] : [])) : {},
    // Every player's first Scene can borrow one, until its outcome is being decided.
    kickers:phase === 'scene' && round === 1 && !drawn && !ballots.length ? library.sets.get(playset)?.kickers ?? [] : [],
    choices:phase === 'tilt' ? signs.filter(s => !tilt.some(c => c.sign === s)).map(sign => ({sign,...tiltOptions(g,sign)})).filter(o => o.cards.length) : [],
    needChoice:phase === 'tilt' && badPlan(g) && !g.extraNeed && g.needOffer?.length ? needOptions(g) : null};
}
