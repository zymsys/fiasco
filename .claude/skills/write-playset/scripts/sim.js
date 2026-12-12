// Drives a real Bad Plan table from the command line, for playtesting decks without phones.
// It uses the app's own game.js and library.js, so deals, legal placements, outcomes, the Tilt and endings are the real ones.
// Run it from the repository root.
//
//   node .claude/skills/write-playset/scripts/sim.js new <state.json> <playset.md> "Priya,Marcus,Dana" [engine.md] [classic|badplan]
//   node .claude/skills/write-playset/scripts/sim.js show <state.json>
//   node .claude/skills/write-playset/scripts/sim.js do <state.json> "<player> <action> [arguments]" ...
//   node .claude/skills/write-playset/scripts/sim.js auto <playset.md> [players] [engine.md] [classic|badplan]
//   node .claude/skills/write-playset/scripts/sim.js matrix <playset.md> [engine.md]      auto at 3, 4 and 5 players under both rule sets
//
// `new` deals at once: the first player puts the playset on the screen and everyone agrees to it.
// `auto` plays a whole game with random legal choices, to prove a deck deals and reaches the credits.
//
// Actions (use the player's name, or "all" to have every player do it in seat order):
//   place <card id> <pair> | pass | name <character name> | ready
//   establish | resolve | vote positive|negative | cut
//   next continue|skip|finish          everyone must choose the same; "all next skip" goes to the Tilt after round one
//   tilt positive|negative <choice> [pair]   the pair is needed under Bad Plan rules
//   need <choice> <pair>               Bad Plan rules: the player closest to zero adds a Need for Act Two
//   tone <text> | judge keep | judge <card number> <player> | reveal | pause | resume | undo
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {act, addPlayer, newRoom, view} from '../../../../game.js';
import {addBuiltIn, installDeck} from '../../../../library.js';

const root = resolve(import.meta.dirname,'..','..','..','..');
const defaultEngine = join(root,'decks','bad-plan-engine.md');

function shelve(playsetFile, engineFile) {
  const engine = addBuiltIn(readFileSync(engineFile || defaultEngine,'utf8'));
  // Built-in decks may name pictures in art/; an import may not. Strip the look so a built-in deck can be simulated too.
  const {deck} = installDeck(readFileSync(playsetFile,'utf8').replace(/\n## Look\n[\s\S]*?(?=\n## |$)/,'\n'));
  if (deck.type !== 'playset') throw Error(playsetFile+' is not a playset.');
  return {playset:deck.name, engine:engine.name};
}
const load = file => JSON.parse(readFileSync(file,'utf8'));
const save = (file, data) => writeFileSync(file, JSON.stringify(data));
const seatOf = (g, who) => {
  const seat = /^\d+$/.test(who) ? Number(who) : g.players.findIndex(p => p.name.toLowerCase() === who.toLowerCase());
  if (!g.players[seat]) throw Error('No player called '+who+'.');
  return seat;
};
const who = (g, seat) => g.players[seat].name+(g.players[seat].character ? ' as '+g.players[seat].character : '');
const pairName = (g, edge) => g.players[edge].name+' + '+g.players[(edge+1)%g.players.length].name;

function deal(g, playset, rules) {
  if (rules) act(g,0,{type:'options',rules});
  const {engine, rules:chosen} = view(g,-1).options;
  act(g,0,{type:'show',playset});
  g.players.forEach((_,seat) => act(g,seat,{type:'ready',on:true,playset,engine,rules:chosen}));
}
function table(g) {
  const lines = ['PHASE '+g.phase+' · round '+g.round+(g.paused ? ' · PAUSED' : '')+(g.rules === 'badplan' ? ' · Bad Plan rules' : '')+
    (['relationships','details','scene','judgment'].includes(g.phase) ? ' · turn: '+g.players[g.turn].name : '')];
  if (g.mode) lines.push('Scene mode: '+g.mode+(g.drawn ? ' · outcome drawn: '+g.drawn : ' · votes so far: '+(Object.entries(g.votes).map(([s,v]) => g.players[s].name+'='+v).join(', ') || 'none')));
  g.edges.forEach((e,i) => lines.push('Pair '+i+' ('+pairName(g,i)+'): '+(e.relationship ? e.relationship.text : '(no relationship yet)')+(e.detail ? '  ['+e.detail.kind+': '+e.detail.text+']' : '')+
    (g.extraNeed?.edge === i ? '  [Act Two Need: '+g.extraNeed.text+']' : '')+g.tilt.filter(c => c.edge === i).map(c => '  [Tilt: '+c.text+']').join('')));
  if (g.piles) lines.push('Outcome piles: '+g.piles.positive.length+' positive, '+g.piles.negative.length+' negative');
  if (g.tilt.length) lines.push('Tilt: '+g.tilt.map(c => c.sign+' “'+c.text+'”').join(' · '));
  if (g.tone?.length) lines.push('Tone lines: '+g.tone.map(t => '“'+t.text+'”').join(' · '));
  if (Object.keys(g.plan ?? {}).length) lines.push('Next step chosen so far: '+Object.entries(g.plan).map(([s,c]) => g.players[s].name+'='+c).join(', '));
  return lines.join('\n');
}
function hands(g) {
  return g.players.map((p,seat) => {
    const v = view(g,seat);
    const counts = ['Relationship','Need','Object','Location'].map(k => v.hand.filter(c => c.kind === k).length+' '+k[0]).join(' ');
    const cards = v.hand.map(c => '  #'+c.id+' '+c.kind.toUpperCase().padEnd(13)+c.text+(c.backName ? '   {back: '+c.backName+'}' : '')+(c.pairs.length ? '   → can go on pair '+c.pairs.join(', ') : '')).join('\n');
    const held = p.outcomes.length ? '\n  Outcomes held: '+p.outcomes.map((c,i) => (i+1)+'. '+c.sign+' '+c.value+' “'+c.text+'”').join(' | ') : '';
    return 'SEAT '+seat+' '+who(g,seat)+' · hand '+v.hand.length+' ('+counts+')\n'+cards+held;
  }).join('\n\n');
}
function prompts(g) {
  const v = view(g,0), lines = [];
  if (v.about.length && g.phase === 'relationships' && g.edges.every(e => !e.relationship)) lines.push('DESCRIPTION (on the shared screen): '+v.about.join(' / '));
  if (v.kickers.length) lines.push('KICKERS offered for '+g.players[g.turn].name+'’s first scene:\n'+v.kickers.map((k,i) => '  '+(i+1)+'. '+k).join('\n'));
  if (g.phase === 'tilt') {
    for (const o of v.choices) lines.push('TILT '+o.sign+', chosen by '+o.seats.map(s => g.players[s].name).join(' and ')+':\n'+o.cards.map((c,i) => '  '+(i+1)+'. '+c.value+' · '+c.text).join('\n'));
    if (v.needChoice) lines.push('ACT TWO NEED, chosen by '+v.needChoice.seats.map(s => g.players[s].name).join(' and ')+' (closest to zero):\n'+v.needChoice.cards.map((c,i) => '  '+(i+1)+'. '+c.text).join('\n'));
  }
  if (g.phase === 'epilogue') {
    lines.push('ENDINGS in reveal order: '+g.endings.map((e,i) => who(g,e.seat)+' ('+(e.score >= 0 ? 'blue ' : 'red ')+Math.abs(e.score)+')'+(i < (g.shown ?? 0) ? ' “'+e.text+'”' : ' (sealed)')).join(' · '));
  }
  return lines.join('\n');
}
function action(g, seat, verb, rest) {
  const actions = {
    place: () => ({type:'place', card:rest[0].replace('#',''), edge:Number(rest[1])}),
    pass: () => ({type:'pass'}),
    name: () => ({type:'name', name:rest.join(' ')}),
    ready: () => ({type:'ready', on:true}),
    establish: () => ({type:'mode', mode:'Establish'}),
    resolve: () => ({type:'mode', mode:'Resolve'}),
    vote: () => ({type:'outcome', sign:rest[0]}),
    cut: () => ({type:'cut'}),
    next: () => ({type:'next', choice:{skip:'skipToTilt'}[rest[0]] ?? rest[0], round:g.round}),
    tilt: () => {
      const option = view(g,seat).choices.find(o => o.sign === rest[0]);
      if (!option) throw Error('No open '+rest[0]+' Tilt.');
      return {type:'tilt', sign:rest[0], card:option.cards[Number(rest[1])-1]?.id, ...(rest[2] !== undefined ? {edge:Number(rest[2])} : {})};
    },
    need: () => ({type:'need', card:view(g,seat).needChoice?.cards[Number(rest[0])-1]?.id, edge:Number(rest[1])}),
    tone: () => ({type:'tone', text:rest.join(' ')}),
    judge: () => rest[0] === 'keep' ? {type:'judge'} : {type:'judge', card:g.players[seat].outcomes[Number(rest[0])-1]?.id, to:seatOf(g,rest[1])},
    reveal: () => ({type:'reveal'}),
    pause: () => ({type:'pause'}),
    resume: () => ({type:'resume'}),
    undo: () => ({type:'undo'}),
  };
  if (!actions[verb]) throw Error('Unknown action “'+verb+'”.');
  return actions[verb]();
}
function perform(g, line) {
  const [name, verb, ...rest] = line.trim().split(/\s+/);
  const before = g.events.at(-1)?.n ?? 0;
  const seats = name.toLowerCase() === 'all' ? g.players.map((_,i) => i) : [seatOf(g,name)];
  for (const seat of seats) { act(g,seat,action(g,seat,verb,rest)); g.rev++; }
  return g.events.filter(e => e.n > before).map(e => '· '+e.text);
}
// After each action, show only what the next player needs. `show` and `new` print every hand.
function next(g) {
  if (['relationships','details'].includes(g.phase)) {
    const cards = view(g,g.turn).hand.filter(c => c.pairs.length);
    return g.players[g.turn].name+' may place:\n'+(cards.map(c => '  #'+c.id+' '+c.kind.toUpperCase().padEnd(13)+c.text+'   → pair '+c.pairs.join(', ')).join('\n') || '  (nothing that fits: must pass)');
  }
  if (g.phase === 'characters') {
    return 'Names on leftover cards (Objects, Needs, Locations, Relationships):\n'+g.players.map((p,seat) => '  '+p.name+(p.character ? ' (now '+p.character+(p.ready ? ', ready' : '')+')' : '')+': '+
      ['Object','Need','Location','Relationship'].map(k => [...new Set(view(g,seat).hand.filter(c => c.kind === k).map(c => c.backName).filter(Boolean))].join(' · ')).filter(Boolean).join('  |  ')).join('\n');
  }
  if (g.phase === 'judgment') return g.players[g.turn].name+' holds: '+(g.players[g.turn].outcomes.map((c,i) => (i+1)+'. '+c.sign+(g.tilt.some(t => t.id === c.id) ? ' (face up as a Tilt, cannot be given)' : '')).join(' | ') || 'no outcomes');
  return '';
}
function report(g, full) { return [table(g), prompts(g), full ? hands(g) : next(g)].filter(Boolean).join('\n\n'); }

// Plays a whole game with random legal choices, to prove a deck deals and finishes.
function autoplay(playset, names, rules) {
  const g = newRoom();
  names.forEach(n => addPlayer(g,n));
  const pick = list => list[Math.floor(Math.random()*list.length)];
  deal(g,playset,rules);
  let guard = 0;
  while (['relationships','details'].includes(g.phase)) {
    if (guard++ > 500) throw Error('Setup did not finish.');
    const options = view(g,g.turn).hand.filter(c => c.pairs.length);
    if (options.length) { const card = pick(options); act(g,g.turn,{type:'place',card:card.id,edge:pick(card.pairs)}); }
    else act(g,g.turn,{type:'pass'});
  }
  g.players.forEach((p,seat) => {
    const backs = view(g,seat).hand.map(c => c.backName).filter(Boolean);
    act(g,seat,{type:'name',name:(backs.slice(0,2).join(' ') || p.name).slice(0,40)});
  });
  g.players.forEach((_,seat) => act(g,seat,{type:'ready',on:true}));
  for (let round = 1; round <= 4; round++) {
    for (let i = 0; i < g.players.length; i++) {
      const seat = g.turn, sign = pick(view(g,seat).available);
      if (Math.random() < .5) { act(g,seat,{type:'mode',mode:'Resolve'}); act(g,seat,{type:'outcome',sign}); }
      else { act(g,seat,{type:'mode',mode:'Establish'}); g.players.forEach((_,other) => { if (other !== seat) act(g,other,{type:'outcome',sign}); }); }
      act(g,seat,{type:'cut'});
    }
    if (round === 4) break;
    g.players.forEach((_,seat) => g.phase === 'break' && act(g,seat,{type:'next',choice:'continue',round:g.round}));
    while (g.phase === 'tilt') {
      const v = view(g,-1), o = v.choices.find(c => !g.tilt.some(t => t.sign === c.sign));
      const free = () => g.edges.map((_,i) => i).filter(i => !g.tilt.some(t => t.edge === i));
      if (o) act(g,o.seats[0],{type:'tilt',sign:o.sign,card:pick(o.cards).id,edge:pick(free())});
      else if (v.needChoice) act(g,v.needChoice.seats[0],{type:'need',card:pick(v.needChoice.cards).id,edge:pick(g.edges.map((_,i) => i))});
    }
  }
  g.players.forEach((_,seat) => g.phase === 'break' && act(g,seat,{type:'next',choice:'finish',round:g.round}));
  while (g.phase === 'judgment') act(g,g.turn,{type:'judge'});
  while (!view(g,0).done) act(g,0,{type:'reveal'});
  return g;
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'new') {
    const [stateFile, playsetFile, names, engineFile, rules] = args;
    const decks = shelve(playsetFile, engineFile);
    const g = newRoom();
    names.split(',').forEach(n => addPlayer(g,n.trim()));
    deal(g,decks.playset,rules);
    save(stateFile,{playsetFile, engineFile:engineFile || defaultEngine, g});
    console.log('Dealt “'+decks.playset+'” to '+g.players.length+' players.\n\n'+report(g,true));
  } else if (command === 'show' || command === 'do') {
    const [stateFile, ...lines] = args;
    const data = load(stateFile);
    shelve(data.playsetFile, data.engineFile);
    const g = data.g;
    for (const line of lines) {
      try { console.log('> '+line+'\n'+perform(g,line).join('\n')); }
      catch (error) { console.log('> '+line+'\n! REFUSED: '+error.message+'\n(Stopped here. Earlier actions in this call were saved.)'); break; }
    }
    save(stateFile,data);
    console.log('\n'+report(g, command === 'show'));
  } else if (command === 'auto') {
    const [playsetFile, names = 'Ann,Ben,Cy,Di', engineFile, rules] = args;
    const decks = shelve(playsetFile, engineFile);
    const g = autoplay(decks.playset, names.split(','), rules);
    console.log('“'+decks.playset+'” played to the credits with '+g.players.length+' players'+(rules === 'badplan' ? ' under Bad Plan rules' : '')+'.');
  } else if (command === 'matrix') {
    const [playsetFile, engineFile] = args;
    const decks = shelve(playsetFile, engineFile);
    for (const names of ['Ann,Ben,Cy','Ann,Ben,Cy,Di','Ann,Ben,Cy,Di,Ed']) for (const rules of ['classic','badplan']) {
      try { autoplay(decks.playset, names.split(','), rules); console.log('ok    '+names.split(',').length+' players, '+rules); }
      catch (error) { console.log('FAIL  '+names.split(',').length+' players, '+rules+': '+error.message); process.exitCode = 1; }
    }
  } else {
    console.log('Usage: sim.js new|show|do|auto|matrix … (see the comment at the top of this file)');
    process.exitCode = 1;
  }
} catch (error) {
  console.error('Error: '+error.message);
  process.exitCode = 1;
}
