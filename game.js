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
// The shared screen's last imported or last used Engine, while it is installed. Otherwise the built-in one.
const defaultEngine = () => library.engines.has(library.preferredEngine) ? library.preferredEngine : 'Bad Plan Engine';
const roomEngine = g => g.engineDeck || library.engines.get(defaultEngine());
const signs = ['positive', 'negative'];
// Classic plays the card edition as printed. Bad Plan rules aim each Tilt at a pair, add a Need for Act Two, and keep the playset's description on screen.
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
  return {phase:'lobby', players:[], edges:[], turn:0, round:1, votes:{}, mode:'', drawn:'', tilt:[], rev:0, paused:false, events:[], undo:[],
    options:{}, tone:[], plan:{}};
}
export function addPlayer(g, rawName) {
  const name = cleanName(rawName);
  check(g.phase === 'lobby' && g.players.length < 5, 'This table has closed seating.');
  check(!g.players.some(p => p.name.toLowerCase() === name.toLowerCase()), 'That name is taken. Pick another.');
  const p = {id:randomUUID(), name, character:'', token:randomUUID(), hand:[], outcomes:[], pick:'', ready:false};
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
const undoable = ['ready','place','pass','mode','outcome','cut','next','tilt','need','judge','reveal'];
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
  say(g, 'The table rewound one step: '+label);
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
// Nobody hosts. The group moves on only when everyone agrees, and the screens name who it is waiting for.
const unready = g => g.players.forEach(p => { p.ready = false; });
// A table follows the screen's preferred Engine and rules until someone picks them in Options. Classic is the first default.
const defaultRules = () => ruleSets.includes(library.preferredRules) ? library.preferredRules : 'classic';
const options = g => ({engine:library.engines.has(g.options?.engine) ? g.options.engine : defaultEngine(), rules:ruleSets.includes(g.options?.rules) ? g.options.rules : defaultRules()});
// “I’m in” is for one playset, Engine and rule set. If any of them changes, even the default Engine, that player is out again.
const agreement = (g, pick) => [pick, options(g).engine, options(g).rules].join('|');
const isIn = (g, p) => !!p.ready && p.readyFor === agreement(g,p.pick);
function deal(g, playset) {
  const {engine, rules} = options(g);
  g.playset = playset;
  g.rules = rules;
  g.engineDeck = library.engines.get(engine) ?? library.engines.get(defaultEngine());
  shuffle(library.sets.get(playset).cards).forEach((c,i) => g.players[i%g.players.length].hand.push(c));
  g.edges = g.players.map(() => ({}));
  stock(g, 2 * g.players.length);
  g.phase = 'relationships';
  unready(g);
  return say(g, 'Everyone is in. Dealing '+playset+'. '+g.players[g.turn].name+' places the first relationship.');
}
const plans = ['continue','skipToTilt','finish'];
function planOK(g, choice) { return plans.includes(choice) && (choice !== 'skipToTilt' || g.round === 1); }
function carryOut(g, choice) {
  g.plan = {};
  if (choice === 'skipToTilt') { g.round = 3; g.phase = 'tilt'; offerNeeds(g); return say(g, 'Act One is over. Time for the Tilt.'); }
  if (choice === 'finish') { g.phase = 'judgment'; g.turn = 0; return say(g, 'The Aftermath begins with Judgment. '+cast(g,0)+' goes first.'); }
  g.round++;
  if (g.round > 4 && !g.piles.positive.length && !g.piles.negative.length) stock(g,g.players.length);
  g.phase = g.round === 3 ? 'tilt':'scene';
  if (g.phase === 'tilt') offerNeeds(g);
  return say(g, g.phase === 'tilt' ? 'Act One is over. Time for the Tilt.' : actName(g)+' continues with '+cast(g,0)+'.');
}
// Tone lines are anonymous, like Let’s Not. Anyone can add one at any time, and only its writer can take it back.
function tone(g, p, a) {
  g.tone ??= [];
  p.id ??= randomUUID(); // Tables saved before tone lines have players without an id.
  if (a.type === 'untone') {
    const line = g.tone.find(t => t.n === a.n);
    check(line && line.by === p.id,'You can only remove your own lines.');
    g.tone = g.tone.filter(t => t !== line);
    return;
  }
  const text = typeof a.text === 'string' ? a.text.trim() : '';
  check(text.length > 0 && text.length <= 100,'Keep each line between 1 and 100 characters.');
  check(g.tone.length < 12,'The screen has room for 12 lines. Remove one first.');
  g.tone.push({n:(g.tone.at(-1)?.n ?? 0)+1, text, by:p.id});
  say(g, 'Someone added a line about the tone.');
}
export function act(g, seat, a) {
  const p = g.players[seat];
  check(p,'Join the table first.');
  // Let’s Not stays anonymous: nobody has to explain why they called it.
  if (a.type === 'pause') { if (!g.paused) say(g,'Someone called Let’s Not. Play is paused.'); g.paused = true; return; }
  if (a.type === 'resume') { check(g.paused,'Already playing.'); g.paused = false; say(g,'Play resumes.'); return; }
  if (a.type === 'tone' || a.type === 'untone') return tone(g,p,a);
  // Anyone can rewind, but only during a Let’s Not, so taking something back is always a group moment.
  if (a.type === 'undo') { check(g.paused,'Call Let’s Not first. Anyone can rewind while play is paused.'); check(g.undo?.length,'There is nothing to undo.'); rewind(g); return; }
  check(!g.paused, 'Play is paused.');
  const active = () => check(seat === g.turn, 'It is another player’s turn.');
  const phase = (...names) => check(names.includes(g.phase), 'This step has already changed.');
  let before = undoable.includes(a.type) ? snapshot(g) : null;
  let label = '';
  switch(a.type) {
    case 'remove': {
      // Anyone can remove someone who hasn't agreed to a playset, such as a little brother who scanned the code.
      phase('lobby');
      const who = g.players[a.who];
      check(Number.isInteger(a.who) && who && (a.who === seat || !isIn(g,who)),'Players who have agreed to a playset can only leave by themselves.');
      say(g, who.name+(a.who === seat ? ' left the table.' : ' was removed by '+p.name+'.'));
      g.players.splice(a.who,1); unready(g); break;
    }
    case 'move': {
      // Each player moves themselves around the circle. Moving changes the relationships, so everyone checks in again.
      phase('lobby');
      const to = seat + a.by;
      check([1,-1].includes(a.by) && g.players[to],'You cannot move further that way.');
      [g.players[seat], g.players[to]] = [g.players[to], g.players[seat]];
      unready(g);
      say(g, 'Seating order: '+g.players.map(x => x.name).join(', ')+'.'); break;
    }
    case 'show':
      // Anyone can put a playset on the shared screen for the room to read. Showing one is not a vote.
      phase('lobby'); check(library.sets.has(a.playset),'Choose an installed playset.');
      if (g.spotlight === a.playset) break;
      g.spotlight = a.playset;
      say(g, p.name+' put '+a.playset+' on the screen.'); break;
    case 'options': {
      phase('lobby');
      const engine = a.engine ?? options(g).engine, rules = a.rules ?? options(g).rules;
      check(library.engines.has(engine) && ruleSets.includes(rules),'Choose an installed Engine and a rule set.');
      g.options = {...g.options, ...(a.engine ? {engine} : {}), ...(a.rules ? {rules} : {})};
      unready(g);
      say(g, p.name+' changed the options to '+engine+' with '+(rules === 'badplan' ? 'Bad Plan' : 'Classic')+' rules. Everyone checks in again.'); break;
    }
    case 'ready': {
      // “I’m in” names what it agrees to, so a change that crossed in the mail can’t deal something nobody saw.
      phase('lobby','characters');
      if (g.phase === 'characters') {
        check(!a.on || p.character,'Name your character first.');
        p.ready = !!a.on;
        if (g.players.every(x => x.ready && x.character)) {
          g.turn = 0; g.phase = 'scene'; unready(g);
          label = say(g, 'Everyone is ready. Act One begins with '+cast(g,0)+'.');
        } else { before = null; say(g, p.name+(p.ready ? ' is ready.' : ' isn’t ready yet.')); }
        break;
      }
      // “I’m in” is the vote: it names one playset. Saying it for another playset changes your vote.
      if (a.on) check(library.sets.has(a.playset) && a.engine === options(g).engine && a.rules === options(g).rules,'The choices changed. Check them and try again.');
      p.ready = !!a.on;
      p.pick = p.ready ? a.playset : '';
      p.readyFor = p.ready ? agreement(g,p.pick) : '';
      const pick = g.players[0].pick;
      if (g.players.length >= 3 && g.players.every(x => isIn(g,x) && x.pick === pick)) label = deal(g,pick);
      else { before = null; say(g, p.name+(p.ready ? ' agreed to '+p.pick+'.' : ' took back their agreement.')); }
      break;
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
      phase('characters'); p.character = cleanName(a.name); p.ready = false;
      say(g, p.name+' will play '+p.character+'.'); break;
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
    case 'next': {
      // Between rounds, everyone chooses what happens next. It happens when they all choose the same thing.
      phase('break'); check(a.round === undefined || a.round === g.round,'This step has already changed.');
      check(planOK(g,a.choice),'That isn’t one of the choices now.');
      g.plan ??= {};
      g.plan[seat] = a.choice;
      if (g.players.every((_,i) => g.plan[i] === a.choice)) label = carryOut(g,a.choice);
      else { before = null; say(g, p.name+' chose what happens next.'); }
      break;
    }
    case 'tilt': {
      phase('tilt'); check(signs.includes(a.sign) && !g.tilt.some(c => c.sign === a.sign),'Choose an open Tilt.');
      const {cards,seats} = tiltOptions(g,a.sign);
      const card = cards.find(c => c.id === a.card);
      check(seats.includes(seat) && card,'One of the indicated players must choose a revealed card.');
      if (badPlan(g)) {
        check(validEdge(g,a.edge),'Choose the pair this twist hits.');
        // One twist per pair, so Act Two’s trouble spreads around the table.
        check(!g.tilt.some(c => c.edge === a.edge),'That pair already has a twist. Choose another pair.');
      }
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
      g.shown = revealed(g) + 1;
      label = say(g, cast(g,ending.seat)+'’s ending: '+ending.text+(finished(g) ? ' That’s the last one. Roll credits.' : ''));
      break;
    }
    case 'again': {
      // After the credits, anyone can take the same group back to the deck picker. Seats, tone lines and options carry over.
      check(finished(g),'Finish the Aftermath first.');
      g.previous = {playset:g.playset, players:g.players.map(({name,character}) => ({name,character})),
        endings:g.endings.map(({seat,score,text}) => ({seat,score,text})), edges:g.edges.map(({relationship,detail}) => ({relationship,detail})),
        tilt:g.tilt.map(({text,edge}) => ({text,edge})), extraNeed:g.extraNeed ?? null};
      for (const x of g.players) Object.assign(x,{character:'', hand:[], outcomes:[], pick:'', ready:false, readyFor:''});
      for (const key of ['playset','rules','engineDeck','piles','endings','shown','needOffer','extraNeed','spotlight']) delete g[key];
      Object.assign(g,{phase:'lobby', edges:[], turn:0, round:1, votes:{}, mode:'', drawn:'', tilt:[], plan:{}, undo:[]});
      say(g, p.name+' took the group back to pick the next playset.');
      before = null; break;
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
  return {phase,turn,round,mode,drawn,tilt,edges,paused,rev,playset,seat,rules:g.rules ?? 'classic',extraNeed:g.extraNeed ?? null,playsets:[...library.sets.keys()],engines:[...library.engines.keys()],
    options:options(g), plan:phase === 'break' ? g.plan ?? {} : {},
    spotlight:phase === 'lobby' && library.sets.has(g.spotlight) ? g.spotlight : '',
    // The last game's recap stays available in the lobby, so starting another doesn't lose it.
    previous:phase === 'lobby' ? g.previous ?? null : null,
    // Tone lines never say who wrote them. Each player is told which are their own, so they can take them back.
    tone:(g.tone ?? []).map(t => ({n:t.n, text:t.text, mine:!!p?.id && t.by === p.id})),
    // Endings stay sealed until their turn. The order itself is public.
    endings:g.endings?.map((e,i) => i < shown ? e : {seat:e.seat}), shown, done:finished(g),
    // As at a real table, everyone can see how many outcomes of each kind a player holds, but not their values.
    players:g.players.map(x => ({name:x.name,character:x.character,pick:phase === 'lobby' && isIn(g,x) ? x.pick : '',ready:phase === 'lobby' ? isIn(g,x) : !!x.ready,positive:count(x.outcomes,'positive'),negative:count(x.outcomes,'negative')})),
    piles:Object.fromEntries(signs.map(s => [s,g.piles?.[s].length ?? 0])),
    waiting:phase === 'scene' && mode === 'Establish' && !drawn ? g.players.flatMap((_,i) => i === turn || g.votes[i] ? [] : [i]) : [],
    events:(g.events ?? []).slice(-6),
    undo:paused ? g.undo?.at(-1)?.label ?? '' : '',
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
    // The lobby is a deck picker: every playset, its poster and the first paragraph of its description. The shared screen gets the whole description.
    decks:phase === 'lobby' ? [...library.sets].map(([name,deck]) => ({name,
      poster:deck.look?.poster ? {src:deck.look.poster,text:deck.look.text ?? '',background:deck.look.background ?? ''} : null,
      about:seat < 0 ? deck.description ?? [] : (deck.description ?? []).slice(0,1)})) : [],
    // Every player's first Scene can borrow one, until its outcome is being decided.
    kickers:phase === 'scene' && round === 1 && !drawn && !ballots.length ? library.sets.get(playset)?.kickers ?? [] : [],
    choices:phase === 'tilt' ? signs.filter(s => !tilt.some(c => c.sign === s)).map(sign => ({sign,...tiltOptions(g,sign)})).filter(o => o.cards.length) : [],
    needChoice:phase === 'tilt' && badPlan(g) && !g.extraNeed && g.needOffer?.length ? needOptions(g) : null};
}
