import {readFile, readdir, stat} from 'node:fs/promises';
import {basename, extname, join} from 'node:path';
import {installDeck} from '../library.js';

export async function importBytes(bytes,filename) {
  const ext = extname(filename).toLowerCase();
  if (ext === '.md') return installDeck(bytes.toString('utf8'));
  if (ext !== '.pdf') throw Error('Choose a deck PDF or Markdown file.');
  const {convertPDF} = await import('./pdf-deck.js');
  return installDeck(await convertPDF(bytes,filename),undefined,{fromPDF:true});
}
export async function importPaths(paths) {
  if (!paths.length) throw Error('Usage: npm run import -- <deck.pdf | deck.md | folder> ...');
  const files=[];
  for(const path of paths){
    if ((await stat(path)).isDirectory()) {
      const entries = await readdir(path,{withFileTypes:true});
      for (const e of entries) {
        if(e.isFile() && (/\.md$/i.test(e.name) || /_PNP_\d{8}\.pdf$/i.test(e.name) && !/rulebook|folding_board|reference_cards/i.test(e.name))) files.push(join(path,e.name));
      }
    } else files.push(path);
  }
  if (!files.length) throw Error('No deck files found. Select a playset, Engine PDF, or Markdown deck.');
  for (const path of files){
    try {
      const result=await importBytes(await readFile(path),basename(path));
      console.log(result.updated ? 'Added card-back names to '+result.path : result.added ? 'Imported '+result.path : 'Already installed: '+result.deck.name);
    } catch(e){process.exitCode=1; console.error(basename(path)+': '+e.message);}
  }
}
