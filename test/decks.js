import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {addBuiltIn, library} from '../library.js';

// Shelve the original decks, as the host screen does when it opens.
if (!library.builtIn.size) {
  for (const file of readdirSync('decks').filter(f => f.endsWith('.md')).sort()) addBuiltIn(readFileSync(join('decks',file),'utf8'));
}
