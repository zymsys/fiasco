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
