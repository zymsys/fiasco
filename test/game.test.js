import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addPlayer, act, newRoom, view, library} from '../game.js';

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
    act(g,0,{type:'start',playset:'Last Broadcast',engine:'Studio Engine'});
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
          for (let j=0;j<n;j++) if(j!==i) {
            const tie = n===3 && j===2 && view(g,j).available.length===2;
            act(g,j,{type:'outcome',sign:tie ? (sign==='positive'?'negative':'positive'):sign});
          }
          if (view(g,i).tied) act(g,2,{type:'outcome',sign});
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
  });
}
