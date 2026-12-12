import {test} from 'node:test';
import assert from 'node:assert/strict';
import './decks.js';
import {addPlayer, act, newRoom, reseat, view, library} from '../game.js';

// Nobody hosts: someone puts a playset on the screen, everyone says they're in, and the deal follows.
function dealAll(g, playset = 'Last Broadcast', options) {
  if (options) act(g,0,{type:'options',...options});
  const {engine,rules} = view(g,-1).options;
  act(g,0,{type:'show',playset});
  g.players.forEach((_,i) => act(g,i,{type:'ready',on:true,playset,engine,rules}));
}
const everyoneReady = g => g.players.forEach((_,i) => act(g,i,{type:'ready',on:true}));
const agree = (g, choice) => { const round = g.round; g.players.forEach((_,i) => act(g,i,{type:'next',choice,round})); };

test('saved hands get their own leftover card names during character setup', () => {
  const g = newRoom();
  addPlayer(g,'Host');
  addPlayer(g,'Guest');
  g.phase = 'characters';
  g.playset = 'Last Broadcast';
  const [first, second] = library.sets.get(g.playset).cards;
  g.players[0].hand = [{id:first.id,kind:first.kind,text:first.text}];
  g.players[1].hand = [second];
  assert.deepEqual(view(g,0).hand.map(c=>c.backName),[first.backName]);
  assert.deepEqual(view(g,1).hand.map(c=>c.backName),[second.backName]);
  assert.equal(view(g,-1).hand,undefined);
});

for (const [n, rounds] of [[3,[1]],[3,[1,3]],[4,[1,2,3,4]],[5,[1,2,3,4,5,6,7]]]) {
  test(n+' seats play rounds '+rounds.join(', ')+' and the epilogue', () => {
    const g = newRoom();
    for (let i=0;i<n;i++) addPlayer(g,'Seat '+i);
    dealAll(g);
    assert.equal(g.players.flatMap(p=>p.hand).length,library.sets.get('Last Broadcast').cards.length);
    assert.equal(view(g,-1).hand,undefined);
    let steps = 0;
    while (['relationships','details'].includes(g.phase)) {
      assert.ok(++steps < 120);
      const card = view(g,g.turn).hand.find(c=>c.pairs.length);
      act(g,g.turn,card ? {type:'place',card:card.id,edge:card.pairs.at(-1)}:{type:'pass'});
    }
    assert.ok(g.edges.every(e=>e.relationship && e.detail));
    assert.equal(g.edges.filter(e=>e.detail.kind==='Need').length,n === 3 ? 1:2);
    for (let i=0;i<n;i++) act(g,i,{type:'name',name:'Character '+i});
    everyoneReady(g);
    for (const r of rounds) {
      assert.equal(g.round,r);
      if (r === 3) {
        assert.equal(g.phase,'tilt');
        for (const o of view(g,-1).choices) act(g,o.seats[0],{type:'tilt',sign:o.sign,card:o.cards[0].id});
      }
      for(let i=0;i<n;i++){
        assert.equal(g.turn,i);
        const mode = i%2 ? 'Resolve':'Establish';
        act(g,i,{type:'mode',mode});
        const sign=view(g,i).available.at((r+i)%2) || view(g,i).available[0];
        if (mode==='Resolve') act(g,i,{type:'outcome',sign});
        else {
          assert.throws(()=>act(g,i,{type:'outcome',sign}));
          for (let j=0;j<n;j++) if(j!==i && !g.drawn) {
            const tie = n===3 && j===2 && view(g,j).available.length===2;
            act(g,j,{type:'outcome',sign:tie ? (sign==='positive'?'negative':'positive'):sign});
          }
          if (view(g,i).split) act(g,2,{type:'outcome',sign});
        }
        assert.equal(g.drawn,sign);
        act(g,i,{type:'cut'});
      }
      assert.equal(g.phase,'break');
      if (r === 1 && rounds[1] === 3) {
        act(g,1,{type:'next',choice:'skipToTilt'});
        assert.equal(g.phase,'break');
        assert.deepEqual(view(g,-1).plan,{1:'skipToTilt'});
        agree(g,'skipToTilt');
        assert.equal(view(g,-1).choices.flatMap(o=>o.cards).length,n);
      } else {
        if (r > 1) assert.throws(()=>act(g,0,{type:'next',choice:'skipToTilt'}),/choices/);
        agree(g,r===rounds.at(-1)?'finish':'continue');
      }
    }
    const gift=view(g,0).owned.find(c=>!c.shown);
    act(g,0,gift ? {type:'judge',card:gift.id,to:1}:{type:'judge'});
    for(let i=1;i<n;i++) act(g,i,{type:'judge'});
    assert.equal(g.phase,'epilogue');
    assert.equal(g.endings.length,n);
    assert.ok(g.endings.every(c=>c.text.length > 10));
    for (let shown=0;shown<n;shown++) {
      const sealed = view(g,-1);
      assert.equal(sealed.done,false);
      assert.deepEqual(sealed.endings.map(e=>'text' in e),g.endings.map((_,i)=>i<shown));
      const next = sealed.endings[shown].seat;
      // Anyone can reveal the next ending, for a player whose phone is out of reach.
      act(g,shown%2 ? (next+1)%n : next,{type:'reveal'});
    }
    assert.equal(view(g,-1).done,true);
    assert.throws(()=>act(g,0,{type:'reveal'}),/Every ending/);
    // After the credits, anyone takes the same group back to pick the next playset. The last game's recap comes along.
    const tokens = g.players.map(p=>p.token), endings = g.endings.map(e=>e.text);
    act(g,n-1,{type:'tone',text:'No spiders'});
    act(g,1,{type:'again'});
    const lobby = view(g,0);
    assert.equal(lobby.phase,'lobby');
    assert.deepEqual(g.players.map(p=>p.token),tokens);
    assert.ok(g.players.every(p=>!p.hand.length && !p.outcomes.length && !p.character && !p.ready));
    assert.deepEqual(lobby.tone.map(t=>t.text),['No spiders']);
    assert.equal(lobby.previous.playset,'Last Broadcast');
    assert.deepEqual(lobby.previous.endings.map(e=>e.text),endings);
    assert.equal(lobby.look,null);
    assert.throws(()=>act(g,0,{type:'again'}),/Finish the Aftermath/);
    dealAll(g);
    assert.equal(g.phase,'relationships');
    assert.equal(view(g,0).previous,null);
  });
}

function table(n, upTo = 'scene', rules) {
  const g = newRoom();
  for (let i=0;i<n;i++) addPlayer(g,'Seat '+i);
  if (upTo === 'lobby') return g;
  dealAll(g,'Last Broadcast',rules ? {rules} : undefined);
  while (['relationships','details'].includes(g.phase)) {
    const card = view(g,g.turn).hand.find(c=>c.pairs.length);
    act(g,g.turn,card ? {type:'place',card:card.id,edge:card.pairs[0]}:{type:'pass'});
  }
  for (let i=0;i<n;i++) act(g,i,{type:'name',name:'Character '+i});
  everyoneReady(g);
  return g;
}

test('an Establish outcome is drawn only when every other player agrees', () => {
  const g = table(5);
  act(g,0,{type:'mode',mode:'Establish'});
  assert.deepEqual(view(g,-1).waiting,[1,2,3,4]);
  act(g,1,{type:'outcome',sign:'negative'});
  act(g,2,{type:'outcome',sign:'negative'});
  act(g,3,{type:'outcome',sign:'negative'});
  // Choices stay private while someone is still deciding.
  assert.deepEqual(view(g,-1).waiting,[4]);
  assert.equal(view(g,-1).split,null);
  act(g,4,{type:'outcome',sign:'positive'});
  const split = view(g,-1);
  assert.equal(split.drawn,'');
  assert.deepEqual(split.split,{positive:[4],negative:[1,2,3]});
  assert.match(split.events.at(-1).text,/split/);
  const steps = g.undo.length;
  act(g,4,{type:'outcome',sign:'positive'});
  assert.equal(g.undo.length,steps);
  act(g,4,{type:'outcome',sign:'negative'});
  const tv = view(g,-1);
  assert.equal(tv.drawn,'negative');
  assert.equal(tv.split,null);
  assert.deepEqual(tv.waiting,[]);
  assert.throws(()=>act(g,4,{type:'outcome',sign:'positive'}),/not awaiting/);
  assert.deepEqual(tv.players.map(p=>[p.positive,p.negative]),[[0,1],[0,0],[0,0],[0,0],[0,0]]);
  assert.deepEqual(tv.piles,{positive:10,negative:9});
  assert.ok(!JSON.stringify(tv.players).includes('value'));
});

test('anyone can rewind during a Let’s Not, without changing who holds each seat', () => {
  const g = table(3);
  const tokens = g.players.map(p=>p.token);
  assert.equal(view(g,1).undo,'');
  act(g,0,{type:'mode',mode:'Resolve'});
  assert.throws(()=>act(g,1,{type:'undo'}),/Let’s Not/);
  act(g,2,{type:'pause'});
  assert.match(view(g,1).undo,/chose to Resolve/);
  act(g,1,{type:'undo'});
  assert.equal(g.mode,'');
  assert.equal(g.paused,true);
  act(g,1,{type:'resume'});
  act(g,0,{type:'mode',mode:'Establish'});
  act(g,1,{type:'outcome',sign:'positive'});
  act(g,2,{type:'outcome',sign:'positive'});
  assert.equal(view(g,0).players[0].positive,1);
  act(g,1,{type:'pause'});
  act(g,2,{type:'undo'});
  const back = view(g,2);
  assert.equal(back.drawn,'');
  assert.equal(back.players[0].positive,0);
  assert.equal(back.myVote,undefined);
  assert.equal(back.piles.positive,6);
  assert.match(back.events.at(-1).text,/rewound/);
  assert.deepEqual(g.players.map(p=>p.token),tokens);
});

test('rewinding the deal returns everyone to the lobby with empty hands', () => {
  const g = table(3,'lobby');
  act(g,0,{type:'pause'});
  assert.throws(()=>act(g,0,{type:'undo'}),/nothing to undo/);
  act(g,0,{type:'resume'});
  dealAll(g);
  act(g,1,{type:'pause'});
  act(g,1,{type:'undo'});
  assert.equal(g.phase,'lobby');
  assert.ok(g.players.every(p=>!p.hand.length));
  assert.equal(view(g,0).playset,undefined);
  addPlayer(g,'Latecomer');
  assert.equal(view(g,-1).players.length,4);
});

test('players arrange themselves in the circle, and anyone not yet in can be removed', () => {
  const g = table(4,'lobby');
  const names = () => view(g,-1).players.map(p=>p.name);
  act(g,1,{type:'move',by:1});
  assert.deepEqual(names(),['Seat 0','Seat 2','Seat 1','Seat 3']);
  act(g,0,{type:'move',by:1});
  assert.deepEqual(names(),['Seat 2','Seat 0','Seat 1','Seat 3']);
  assert.throws(()=>act(g,3,{type:'move',by:1}),/cannot move/);
  const {engine,rules} = view(g,-1).options;
  act(g,3,{type:'ready',on:true,playset:'Last Broadcast',engine,rules});
  assert.throws(()=>act(g,0,{type:'remove',who:3}),/only leave by themselves/);
  // Moving changes the circle, so everyone checks in again.
  act(g,2,{type:'move',by:-1});
  assert.equal(view(g,-1).players[3].ready,false);
  act(g,0,{type:'remove',who:3});
  assert.match(g.events.at(-1).text,/removed by Seat 2/);
  act(g,1,{type:'remove',who:1});
  assert.deepEqual(names(),['Seat 2','Seat 0']);
  addPlayer(g,'Seat 4');
  dealAll(g);
  assert.throws(()=>act(g,0,{type:'remove',who:1}),/already changed/);
});

test('the deal waits until everyone is in on the same playset, and any change of options checks everyone out', () => {
  const g = table(3,'lobby');
  const opts = () => view(g,-1).options;
  const inFor = (seat, playset) => act(g,seat,{type:'ready',on:true,playset,...opts()});
  // Putting a playset on the screen is not a vote, even for the one who put it there.
  act(g,0,{type:'show',playset:'Last Broadcast'});
  assert.equal(view(g,1).spotlight,'Last Broadcast');
  assert.ok(view(g,-1).players.every(p=>!p.ready && !p.pick));
  inFor(0,'Last Broadcast'); inFor(1,'Last Broadcast');
  act(g,2,{type:'show',playset:'Doing Time, Badly'});
  inFor(2,'Doing Time, Badly');
  // Two to one is not a decision. Nobody deals until the group agrees.
  assert.equal(g.phase,'lobby');
  assert.deepEqual(view(g,-1).players.map(p=>[p.pick,p.ready]),[['Last Broadcast',true],['Last Broadcast',true],['Doing Time, Badly',true]]);
  // The holdout talks the others round. Saying you're in for another playset moves your vote.
  inFor(0,'Doing Time, Badly');
  assert.deepEqual(view(g,-1).players[0],{...view(g,-1).players[0],pick:'Doing Time, Badly',ready:true});
  act(g,1,{type:'ready',on:false});
  assert.deepEqual([view(g,-1).players[1].pick,view(g,-1).players[1].ready],['',false]);
  act(g,2,{type:'options',rules:'badplan'});
  assert.ok(view(g,-1).players.every(p=>!p.ready));
  assert.throws(()=>act(g,0,{type:'ready',on:true,playset:'Doing Time, Badly',engine:'Bad Plan Engine',rules:'classic'}),/choices changed/);
  for (const i of [0,1]) inFor(i,'Doing Time, Badly');
  assert.equal(g.phase,'lobby');
  inFor(2,'Doing Time, Badly');
  assert.equal(g.phase,'relationships');
  assert.equal(g.playset,'Doing Time, Badly');
  assert.equal(view(g,-1).rules,'badplan');
  assert.match(g.events.at(-1).text,/Everyone is in/);
});

test('anyone can add an anonymous tone line at any time, and only its writer can take it back', () => {
  const g = table(3);
  act(g,1,{type:'tone',text:'No spiders'});
  act(g,2,{type:'pause'});
  act(g,0,{type:'tone',text:'Keep it silly'});
  assert.deepEqual(view(g,-1).tone.map(t=>t.text),['No spiders','Keep it silly']);
  assert.deepEqual(view(g,1).tone.map(t=>t.mine),[true,false]);
  assert.ok(!JSON.stringify(view(g,2)).includes('Seat 1 added'));
  assert.match(g.events.at(-1).text,/^Someone added/);
  const spiders = view(g,1).tone[0].n;
  assert.throws(()=>act(g,0,{type:'untone',n:spiders}),/your own/);
  act(g,1,{type:'untone',n:spiders});
  assert.deepEqual(view(g,-1).tone.map(t=>t.text),['Keep it silly']);
  assert.throws(()=>act(g,0,{type:'tone',text:'  '}),/between 1 and 100/);
});

test('announcements describe public play without revealing an early vote or who paused', () => {
  const g = table(3);
  assert.deepEqual(view(g,1).kickers,library.sets.get('Last Broadcast').kickers);
  assert.ok(view(g,1).kickers.length);
  act(g,0,{type:'mode',mode:'Establish'});
  act(g,1,{type:'outcome',sign:'negative'});
  assert.equal(view(g,2).events.at(-1).text,'Seat 1 has chosen.');
  assert.equal(view(g,2).split,null);
  assert.deepEqual(view(g,1).kickers,[]);
  act(g,2,{type:'pause'});
  const text = view(g,0).events.at(-1).text;
  assert.match(text,/Let’s Not/);
  assert.ok(!text.includes('Seat 2'));
});

test('a rejoin link moves a seat to a new device', () => {
  const g = table(3);
  const old = g.players[1].token;
  const fresh = reseat(g,1);
  assert.notEqual(fresh,old);
  assert.equal(g.players[1].token,fresh);
  assert.throws(()=>reseat(g,7),/no longer/);
});
test('the playset description is shown while the table is set up, then put away', () => {
  const g = newRoom();
  for (const n of ['A','B','C']) addPlayer(g,n);
  const deck = library.sets.get('Last Broadcast');
  library.sets.set('Described',{...deck,name:'Described',description:['A station on its final night.']});
  try {
    assert.deepEqual(view(g,-1).about,[]);
    dealAll(g,'Described');
    assert.deepEqual(view(g,-1).about,['A station on its final night.']);
    while (['relationships','details'].includes(g.phase)) {
      const card = view(g,g.turn).hand.find(c=>c.pairs.length);
      act(g,g.turn,card ? {type:'place',card:card.id,edge:card.pairs.at(-1)}:{type:'pass'});
    }
    for (let i=0;i<3;i++) act(g,i,{type:'name',name:'Character '+i});
    assert.deepEqual(view(g,-1).about,['A station on its final night.']);
    everyoneReady(g);
    assert.deepEqual(view(g,-1).about,[]);
  } finally { library.sets.delete('Described'); }
});

// Each player Resolves their own scene, alternating positive and negative, so both Tilt piles have cards.
function playRound(g) {
  for (let i=0;i<g.players.length;i++) {
    act(g,i,{type:'mode',mode:'Resolve'});
    act(g,i,{type:'outcome',sign:i%2 ? 'negative':'positive'});
    act(g,i,{type:'cut'});
  }
}

test('every player can borrow a Kicker for their first scene, but not later', () => {
  const g = table(3);
  act(g,0,{type:'mode',mode:'Resolve'});
  act(g,0,{type:'outcome',sign:'positive'});
  assert.deepEqual(view(g,1).kickers,[]);
  act(g,0,{type:'cut'});
  assert.deepEqual(view(g,1).kickers,library.sets.get('Last Broadcast').kickers);
  act(g,1,{type:'mode',mode:'Resolve'});
  act(g,1,{type:'outcome',sign:'positive'});
  act(g,1,{type:'cut'});
  act(g,2,{type:'mode',mode:'Resolve'});
  act(g,2,{type:'outcome',sign:'negative'});
  act(g,2,{type:'cut'});
  agree(g,'continue');
  assert.deepEqual(view(g,0).kickers,[]);
});

test('a bigger total never gets a worse ending than a smaller one', () => {
  const g = table(4);
  const card = (sign,value) => ({sign,value,text:'',id:sign+value+Math.random()});
  g.players[0].outcomes = [card('positive',5),card('positive',1)];
  g.players[3].outcomes = [card('positive',5),card('positive',2)];
  g.phase = 'judgment'; g.turn = 0;
  for (let i=0;i<4;i++) act(g,i,{type:'judge'});
  const ranks = Object.fromEntries(g.endings.map(e=>[e.seat,e.rank]));
  assert.ok(ranks[3] > ranks[0]);
  assert.equal(g.endings[0].seat,3);
});

test('classic rules ignore Bad Plan options and keep the Tilt as printed', () => {
  const g = table(3);
  assert.equal(view(g,-1).rules,'classic');
  assert.deepEqual(view(g,-1).about,[]);
  playRound(g);
  agree(g,'skipToTilt');
  assert.equal(view(g,-1).needChoice,null);
  for (const o of view(g,-1).choices) act(g,o.seats[0],{type:'tilt',sign:o.sign,card:o.cards[0].id});
  assert.equal(g.phase,'scene');
  assert.ok(g.tilt.every(c=>!('edge' in c)));
});

test('Bad Plan rules aim each twist at a pair and add a Need for Act Two', () => {
  const g = table(3,'scene','badplan');
  const tv = view(g,-1);
  assert.equal(tv.rules,'badplan');
  assert.ok(tv.about.length);
  playRound(g);
  agree(g,'skipToTilt');
  const need = view(g,-1).needChoice;
  assert.ok(need.cards.length > 0 && need.cards.length <= 3);
  assert.ok(need.cards.every(c=>c.kind === 'Need'));
  // Totals are +1..5, -1..5 and +1..5: whoever is closest to zero chooses.
  const least = Math.min(...g.players.map(p=>Math.abs(p.outcomes.reduce((v,c)=>v+(c.sign==='positive'?c.value:-c.value),0))));
  assert.ok(need.seats.length >= 1 && need.seats.every(s=>Math.abs(g.players[s].outcomes.reduce((v,c)=>v+(c.sign==='positive'?c.value:-c.value),0)) === least));
  const [first, second] = view(g,-1).choices;
  assert.throws(()=>act(g,first.seats[0],{type:'tilt',sign:first.sign,card:first.cards[0].id}),/pair/);
  act(g,first.seats[0],{type:'tilt',sign:first.sign,card:first.cards[0].id,edge:1});
  // One twist per pair.
  assert.throws(()=>act(g,second.seats[0],{type:'tilt',sign:second.sign,card:second.cards[0].id,edge:1}),/already has a twist/);
  act(g,second.seats[0],{type:'tilt',sign:second.sign,card:second.cards[0].id,edge:0});
  assert.equal(g.phase,'tilt');
  assert.deepEqual(g.tilt.map(c=>c.edge),[1,0]);
  const other = [0,1,2].find(s=>!need.seats.includes(s));
  if (other !== undefined) assert.throws(()=>act(g,other,{type:'need',card:need.cards[0].id,edge:2}),/closest to zero/);
  act(g,need.seats[0],{type:'need',card:need.cards[0].id,edge:2});
  assert.equal(g.phase,'scene');
  assert.equal(view(g,-1).extraNeed.edge,2);
  assert.equal(view(g,-1).extraNeed.text,need.cards[0].text);
  assert.ok(g.players.every(p=>!p.hand.some(c=>c.id===need.cards[0].id)));
  assert.match(g.events.at(-1).text,/Act Two begins/);
  act(g,2,{type:'pause'});
  act(g,0,{type:'undo'});
  assert.equal(g.phase,'tilt');
  assert.equal(view(g,-1).extraNeed,null);
});

test('the lobby lists posters, and the dealt playset dresses the table', () => {
  const g = table(3,'lobby');
  const lobby = view(g,0);
  assert.equal(lobby.look,null);
  const deck = lobby.decks.find(d=>d.name === 'Last Broadcast');
  assert.equal(deck.poster.src,'art/last-broadcast-poster.webp');
  assert.equal(deck.about.length,1);
  dealAll(g);
  assert.deepEqual(view(g,-1).look,library.sets.get('Last Broadcast').look);
  assert.deepEqual(view(g,-1).decks,[]);
});

test('tables offer the screen’s preferred Engine, and a change of default takes everyone out', () => {
  const engine = library.engines.get('Bad Plan Engine');
  library.engines.set('House Engine',{...engine,name:'House Engine'});
  try {
    const g = table(3,'lobby');
    assert.equal(view(g,-1).options.engine,'Bad Plan Engine');
    for (const i of [0,1]) act(g,i,{type:'ready',on:true,playset:'Last Broadcast',engine:'Bad Plan Engine',rules:'classic'});
    // The screen imports another Engine. The open lobby follows it, and nobody is in for a game they didn't see.
    library.preferredEngine = 'House Engine';
    assert.equal(view(g,-1).options.engine,'House Engine');
    assert.ok(view(g,-1).players.every(p=>!p.ready));
    for (const i of [0,1,2]) act(g,i,{type:'ready',on:true,playset:'Last Broadcast',engine:'House Engine',rules:'classic'});
    assert.equal(g.engineDeck.name,'House Engine');
    // An Engine picked in Options stays, whatever the default does.
    const h = table(3,'lobby');
    act(h,0,{type:'options',engine:'Bad Plan Engine'});
    assert.equal(view(h,-1).options.engine,'Bad Plan Engine');
    // A preference that is no longer installed falls back to the built-in Engine.
    library.preferredEngine = 'Gone Engine';
    assert.equal(table(3,'lobby') && view(table(3,'lobby'),-1).options.engine,'Bad Plan Engine');
  } finally { library.engines.delete('House Engine'); library.preferredEngine = ''; }
});

test('tables start with the screen’s preferred rules, Classic at first', () => {
  try {
    assert.equal(view(table(3,'lobby'),-1).options.rules,'classic');
    library.preferredRules = 'badplan';
    const g = table(3,'lobby');
    assert.equal(view(g,-1).options.rules,'badplan');
    act(g,0,{type:'options',rules:'classic'});
    library.preferredRules = 'badplan';
    assert.equal(view(g,-1).options.rules,'classic');
  } finally { library.preferredRules = ''; }
});
