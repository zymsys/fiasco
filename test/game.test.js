import {test} from 'node:test';
import assert from 'node:assert/strict';
import './decks.js';
import {addPlayer, act, newRoom, reseat, view, library} from '../game.js';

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
    act(g,0,{type:'start',playset:'Last Broadcast',engine:'Bad Plan Engine'});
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
    act(g,0,{type:'scenes'});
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
        assert.throws(()=>act(g,1,{type:'skipToTilt'}),/first player/);
        act(g,0,{type:'skipToTilt'});
        assert.equal(view(g,-1).choices.flatMap(o=>o.cards).length,n);
      } else {
        if (r > 1) assert.throws(()=>act(g,0,{type:'skipToTilt'}));
        act(g,0,{type:r===rounds.at(-1)?'finish':'continue'});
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
      const other = [1,2].find(s=>s!==next);
      assert.throws(()=>act(g,other,{type:'reveal'}),/another player/);
      act(g,shown%2 ? 0 : next,{type:'reveal'});
    }
    assert.equal(view(g,-1).done,true);
    assert.throws(()=>act(g,0,{type:'reveal'}),/Every ending/);
  });
}

function table(n, upTo = 'scene', rules) {
  const g = newRoom();
  for (let i=0;i<n;i++) addPlayer(g,'Seat '+i);
  if (upTo === 'lobby') return g;
  act(g,0,{type:'start',playset:'Last Broadcast',engine:'Bad Plan Engine',rules,limits:'No jokes about pets.'});
  while (['relationships','details'].includes(g.phase)) {
    const card = view(g,g.turn).hand.find(c=>c.pairs.length);
    act(g,g.turn,card ? {type:'place',card:card.id,edge:card.pairs[0]}:{type:'pass'});
  }
  for (let i=0;i<n;i++) act(g,i,{type:'name',name:'Character '+i});
  act(g,0,{type:'scenes'});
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

test('the host can rewind mistaken steps, even during a pause, without changing who holds each seat', () => {
  const g = table(3);
  const tokens = g.players.map(p=>p.token);
  assert.equal(view(g,1).undo,'');
  assert.match(view(g,0).undo,/Act One begins/);
  act(g,0,{type:'mode',mode:'Resolve'});
  assert.throws(()=>act(g,1,{type:'undo'}),/first player/);
  act(g,2,{type:'pause'});
  act(g,0,{type:'undo'});
  assert.equal(g.mode,'');
  assert.equal(g.paused,true);
  act(g,1,{type:'resume'});
  act(g,0,{type:'mode',mode:'Establish'});
  act(g,1,{type:'outcome',sign:'positive'});
  act(g,2,{type:'outcome',sign:'positive'});
  assert.equal(view(g,0).players[0].positive,1);
  act(g,0,{type:'undo'});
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
  assert.throws(()=>act(g,0,{type:'undo'}),/nothing to undo/);
  act(g,0,{type:'start',playset:'Last Broadcast',engine:'Bad Plan Engine'});
  act(g,0,{type:'undo'});
  assert.equal(g.phase,'lobby');
  assert.ok(g.players.every(p=>!p.hand.length));
  assert.equal(view(g,0).playset,undefined);
  addPlayer(g,'Latecomer');
  assert.equal(view(g,-1).players.length,4);
});

test('the host arranges the lobby circle and anyone can leave before the deal', () => {
  const g = table(4,'lobby');
  const names = () => view(g,-1).players.map(p=>p.name);
  act(g,0,{type:'move',who:1,by:1});
  assert.deepEqual(names(),['Seat 0','Seat 2','Seat 1','Seat 3']);
  assert.throws(()=>act(g,0,{type:'move',who:1,by:-1}),/cannot move/);
  assert.throws(()=>act(g,0,{type:'move',who:3,by:1}),/cannot move/);
  assert.throws(()=>act(g,1,{type:'move',who:2,by:1}),/first player/);
  assert.throws(()=>act(g,1,{type:'remove',who:2}),/Only the host/);
  act(g,3,{type:'remove',who:3});
  act(g,0,{type:'remove',who:1});
  assert.deepEqual(names(),['Seat 0','Seat 1']);
  addPlayer(g,'Seat 2');
  act(g,0,{type:'start',playset:'Last Broadcast',engine:'Bad Plan Engine'});
  assert.throws(()=>act(g,0,{type:'remove',who:1}),/already changed/);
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
    act(g,0,{type:'start',playset:'Described',engine:'Bad Plan Engine'});
    assert.deepEqual(view(g,-1).about,['A station on its final night.']);
    while (['relationships','details'].includes(g.phase)) {
      const card = view(g,g.turn).hand.find(c=>c.pairs.length);
      act(g,g.turn,card ? {type:'place',card:card.id,edge:card.pairs.at(-1)}:{type:'pass'});
    }
    for (let i=0;i<3;i++) act(g,i,{type:'name',name:'Character '+i});
    assert.deepEqual(view(g,-1).about,['A station on its final night.']);
    act(g,0,{type:'scenes'});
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
  act(g,0,{type:'continue'});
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
  assert.equal(view(g,-1).limits,'');
  assert.deepEqual(view(g,-1).about,[]);
  playRound(g);
  act(g,0,{type:'skipToTilt'});
  assert.equal(view(g,-1).needChoice,null);
  for (const o of view(g,-1).choices) act(g,o.seats[0],{type:'tilt',sign:o.sign,card:o.cards[0].id});
  assert.equal(g.phase,'scene');
  assert.ok(g.tilt.every(c=>!('edge' in c)));
});

test('Bad Plan rules aim each twist at a pair and add a Need for Act Two', () => {
  const g = table(3,'scene','badplan');
  const tv = view(g,-1);
  assert.equal(tv.rules,'badplan');
  assert.equal(tv.limits,'No jokes about pets.');
  assert.ok(tv.about.length);
  playRound(g);
  act(g,0,{type:'skipToTilt'});
  const need = view(g,-1).needChoice;
  assert.ok(need.cards.length > 0 && need.cards.length <= 3);
  assert.ok(need.cards.every(c=>c.kind === 'Need'));
  // Totals are +1..5, -1..5 and +1..5: whoever is closest to zero chooses.
  const least = Math.min(...g.players.map(p=>Math.abs(p.outcomes.reduce((v,c)=>v+(c.sign==='positive'?c.value:-c.value),0))));
  assert.ok(need.seats.length >= 1 && need.seats.every(s=>Math.abs(g.players[s].outcomes.reduce((v,c)=>v+(c.sign==='positive'?c.value:-c.value),0)) === least));
  for (const o of view(g,-1).choices) {
    assert.throws(()=>act(g,o.seats[0],{type:'tilt',sign:o.sign,card:o.cards[0].id}),/pair/);
    act(g,o.seats[0],{type:'tilt',sign:o.sign,card:o.cards[0].id,edge:1});
  }
  assert.equal(g.phase,'tilt');
  assert.ok(g.tilt.every(c=>c.edge === 1));
  const other = [0,1,2].find(s=>!need.seats.includes(s));
  if (other !== undefined) assert.throws(()=>act(g,other,{type:'need',card:need.cards[0].id,edge:2}),/closest to zero/);
  act(g,need.seats[0],{type:'need',card:need.cards[0].id,edge:2});
  assert.equal(g.phase,'scene');
  assert.equal(view(g,-1).extraNeed.edge,2);
  assert.equal(view(g,-1).extraNeed.text,need.cards[0].text);
  assert.ok(g.players.every(p=>!p.hand.some(c=>c.id===need.cards[0].id)));
  assert.match(g.events.at(-1).text,/Act Two begins/);
  act(g,0,{type:'undo'});
  assert.equal(g.phase,'tilt');
  assert.equal(view(g,-1).extraNeed,null);
});

test('the lobby lists posters, and the dealt playset dresses the table', () => {
  const g = table(3,'lobby');
  const lobby = view(g,0);
  assert.equal(lobby.look,null);
  assert.equal(lobby.posters['Last Broadcast'].src,'art/last-broadcast-poster.webp');
  act(g,0,{type:'start',playset:'Last Broadcast',engine:'Bad Plan Engine'});
  assert.deepEqual(view(g,-1).look,library.sets.get('Last Broadcast').look);
  assert.deepEqual(view(g,-1).posters,{});
});
