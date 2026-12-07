import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {installDeck, loadLibrary, parseDeck} from '../library.js';

test('an author can install a Markdown playset without overwriting an existing deck', t => {
  const dir = mkdtempSync(join(tmpdir(),'deck-library-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const text = readFileSync('decks/last-broadcast.md','utf8').replace('# Last Broadcast','# Test station');
  const first = installDeck(text,dir);
  assert.equal(first.added,true);
  assert.equal(installDeck(text,dir).added,false);
  assert.throws(()=>installDeck(text+'- Another place\n',dir),/already uses/);
  assert.equal(readFileSync(first.path,'utf8'),text);
  assert.deepEqual(loadLibrary(dir).sets.get('Test station'),parseDeck(text));
});
test('reject incomplete engines and unknown playset sections',()=>{
  assert.throws(()=>parseDeck(readFileSync('decks/studio-engine.md','utf8').replace('- 0 |','- 1 |')),/zero/);
  assert.throws(()=>parseDeck('# Example\n## Places\n- Somewhere'),/Unknown section/);
});

test('a PDF reimport adds card backs to a matching front-only import', t => {
  const dir = mkdtempSync(join(tmpdir(),'deck-backs-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const named = readFileSync('decks/last-broadcast.md','utf8').replace('# Last Broadcast','# Nightly News');
  const fronts = named.replace(/^  Name: .+\n/gm,'');
  const {path} = installDeck(fronts,dir);
  assert.throws(()=>installDeck(named.replace('Former co-hosts','Former hosts'),dir,{fromPDF:true}),/already uses/);
  assert.equal(readFileSync(path,'utf8'),fronts);
  assert.equal(installDeck(named,dir,{fromPDF:true}).updated,true);
  assert.equal(loadLibrary(dir).sets.get('Nightly News').cards[0].backName,'Frankie');
  assert.deepEqual(installDeck(named,dir,{fromPDF:true}),{deck:parseDeck(named),added:false});
});

test('a playset may suggest Kickers, and a PDF reimport adds them to an earlier import', t => {
  const dir = mkdtempSync(join(tmpdir(),'deck-kickers-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const full = readFileSync('decks/last-broadcast.md','utf8').replace('# Last Broadcast','# Late Edition');
  const plain = full.replace(/\n## Kickers\n[\s\S]*$/,'');
  assert.equal(parseDeck(full).kickers.length,4);
  assert.equal('kickers' in parseDeck(plain),false);
  assert.throws(()=>parseDeck(readFileSync('decks/studio-engine.md','utf8')+'\n## Kickers\n- An opening\n'),/Expected sections/);
  const {path} = installDeck(plain,dir);
  assert.throws(()=>installDeck(full,dir),/already uses/);
  assert.equal(installDeck(full,dir,{fromPDF:true}).updated,true);
  assert.equal(readFileSync(path,'utf8'),full);
  assert.deepEqual(loadLibrary(dir).sets.get('Late Edition').kickers,parseDeck(full).kickers);
});
