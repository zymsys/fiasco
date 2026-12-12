import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './decks.js';
import {installDeck, library, parseDeck} from '../library.js';

// The sample for imports, without the built-in deck's own Look: an import may not borrow the app's pictures.
const lastBroadcast = readFileSync('decks/last-broadcast.md','utf8').replace(/\n## Look\n[\s\S]*$/,'\n');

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
  assert.equal(library.sets.get('Last Broadcast').cards[0].text.includes('Former co-hosts'),true);
});
test('reject incomplete engines and unknown playset sections',()=>{
  assert.throws(()=>parseDeck(readFileSync('decks/bad-plan-engine.md','utf8').replace('- 0 |','- 1 |')),/zero/);
  assert.throws(()=>parseDeck('# Example\n## Places\n- Somewhere'),/Unknown section/);
});
test('a playset may suggest Kickers, but an Engine may not', () => {
  const plain = lastBroadcast.replace(/\n## Kickers\n[\s\S]*$/,'');
  assert.equal(parseDeck(lastBroadcast).kickers.length,5);
  assert.equal('kickers' in parseDeck(plain),false);
  assert.throws(()=>parseDeck(readFileSync('decks/bad-plan-engine.md','utf8')+'\n## Kickers\n- An opening\n'),/Expected sections/);
});
test('paragraphs before the first section describe the deck', () => {
  const plain = lastBroadcast.replace(/^A small radio station[\s\S]*?\n(?=## )/m,'');
  const text = plain.replace('# Last Broadcast\n','# Last Broadcast\n\nA station on its final night.\nEveryone wants the last word.\n\nInvent your own disaster.\n');
  assert.deepEqual(parseDeck(text).description,['A station on its final night. Everyone wants the last word.','Invent your own disaster.']);
  assert.equal('description' in parseDeck(plain),false);
  assert.throws(()=>parseDeck(lastBroadcast.replace('## Needs\n','## Needs\nA stray paragraph.\n')),/Line \d+: Use one - bullet/);
  assert.throws(()=>parseDeck('# Example\n- A card before any section'),/Line 2: Use one - bullet/);
});

const withLook = (title, lines) => lastBroadcast.replace('# Last Broadcast','# '+title)+'\n## Look\n'+lines.map(l=>'- '+l).join('\n')+'\n';
test('a playset can set its look, if its text stays readable across a room', () => {
  const deck = parseDeck(withLook('Dressed',['Poster: https://example.com/p.webp','Background: #141a2e','Text: #fff7e6','Accent: #ffc66d']));
  assert.deepEqual(deck.look,{poster:'https://example.com/p.webp',background:'#141a2e',text:'#fff7e6',accent:'#ffc66d'});
  assert.throws(()=>parseDeck(withLook('Murky',['Background: #333333','Text: #777777'])),/contrast is .*7:1/);
  assert.throws(()=>parseDeck(withLook('Dim accent',['Background: #141a2e','Text: #fff7e6','Accent: #3a3f5a'])),/Accent/);
  assert.throws(()=>parseDeck(withLook('Half',['Background: #141a2e'])),/both Background and Text/);
  assert.throws(()=>parseDeck(withLook('Plain web',['Poster: http://example.com/p.webp'])),/https/);
  assert.throws(()=>parseDeck(withLook('Typo',['Colour: #ffffff'])),/Poster, Backdrop/);
  assert.throws(()=>parseDeck(readFileSync('decks/bad-plan-engine.md','utf8')+'\n## Look\n- Text: #ffffff\n'),/Expected sections/);
});
test('an imported deck cannot borrow the pictures that ship with the app', () => {
  assert.throws(()=>installDeck(withLook('Borrower',['Poster: art/last-broadcast-poster.webp'])),/https/);
  assert.equal(installDeck(withLook('Lender',['Poster: https://example.com/p.webp'])).added,true);
});
