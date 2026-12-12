import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './decks.js';
import {installDeck, library, parseDeck} from '../library.js';

const lastBroadcast = readFileSync('decks/last-broadcast.md','utf8');

test('an imported playset joins the library, and importing it again keeps one copy', () => {
  const text = lastBroadcast.replace('# Last Broadcast','# Test station');
  assert.deepEqual(installDeck(text),{deck:parseDeck(text),added:true,updated:false});
  assert.deepEqual(installDeck(text),{deck:parseDeck(text),added:false});
  assert.deepEqual(library.sets.get('Test station'),parseDeck(text));
});
test('importing a changed deck with the same title replaces the earlier import', () => {
  const named = lastBroadcast.replace('# Last Broadcast','# Nightly News');
  installDeck(named.replace(/^  Name: .+\n/gm,''));
  assert.equal(library.sets.get('Nightly News').cards[0].backName,undefined);
  assert.equal(installDeck(named).updated,true);
  assert.equal(library.sets.get('Nightly News').cards[0].backName,'Frankie');
});
test('an import cannot replace a built-in deck', () => {
  assert.throws(()=>installDeck(lastBroadcast.replace('Former co-hosts','Former hosts')),/built-in playset/);
  assert.equal(library.sets.get('Last Broadcast').cards[0].text.startsWith('Former co-hosts'),true);
});
test('reject incomplete engines and unknown playset sections',()=>{
  assert.throws(()=>parseDeck(readFileSync('decks/bad-plan-engine.md','utf8').replace('- 0 |','- 1 |')),/zero/);
  assert.throws(()=>parseDeck('# Example\n## Places\n- Somewhere'),/Unknown section/);
});
test('a playset may suggest Kickers, but an Engine may not', () => {
  const plain = lastBroadcast.replace(/\n## Kickers\n[\s\S]*$/,'');
  assert.equal(parseDeck(lastBroadcast).kickers.length,4);
  assert.equal('kickers' in parseDeck(plain),false);
  assert.throws(()=>parseDeck(readFileSync('decks/bad-plan-engine.md','utf8')+'\n## Kickers\n- An opening\n'),/Expected sections/);
});
test('paragraphs before the first section describe the deck', () => {
  const plain = lastBroadcast.replace(/^A small radio station.*\n/m,'');
  const text = plain.replace('# Last Broadcast\n','# Last Broadcast\n\nA station on its final night.\nEveryone wants the last word.\n\nInvent your own disaster.\n');
  assert.deepEqual(parseDeck(text).description,['A station on its final night. Everyone wants the last word.','Invent your own disaster.']);
  assert.equal('description' in parseDeck(plain),false);
  assert.throws(()=>parseDeck(lastBroadcast.replace('## Needs\n','## Needs\nA stray paragraph.\n')),/Line \d+: Use one - bullet/);
  assert.throws(()=>parseDeck('# Example\n- A card before any section'),/Line 2: Use one - bullet/);
});
