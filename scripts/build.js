import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {copyFile, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Builds the static app into dist/. The same files serve the hosted site and the local server.
const out = 'dist';
await rm(out,{recursive:true,force:true});
await mkdir(join(out,'vendor'),{recursive:true});

// The original decks in decks/ ship inside the app. Purchased decks are imported on the host screen and never bundled.
const builtInDecks = {
  name:'built-in-decks',
  setup(b) {
    b.onResolve({filter:/^built-in-decks$/},() => ({path:'decks',namespace:'decks'}));
    b.onLoad({filter:/.*/,namespace:'decks'},async () => {
      const files = (await readdir('decks')).filter(f => f.endsWith('.md')).sort();
      const decks = await Promise.all(files.map(f => readFile(join('decks',f),'utf8')));
      return {contents:'export default '+JSON.stringify(decks)+';',loader:'js',watchFiles:files.map(f => join('decks',f))};
    });
  },
};
// File names carry a content hash, so a page and its scripts always come from the same build,
// even while a new version is still reaching every server.
// Each build gets an id. The shared screen sends its id to phones, and a phone running a different build offers to reload.
const buildId = Date.now().toString(36);
const result = await build({
  entryPoints:['public/app.js','public/style.css'],
  bundle:true,splitting:true,format:'esm',target:'es2022',platform:'browser',
  outdir:out,entryNames:'[name]-[hash]',chunkNames:'chunks/[name]-[hash]',minify:true,sourcemap:true,
  plugins:[builtInDecks],logLevel:'warning',metafile:true,define:{__BUILD__:JSON.stringify(buildId)},
});
const built = Object.entries(result.metafile.outputs).filter(([,o]) => o.entryPoint).map(([path]) => path.slice(out.length+1));
const named = ext => built.find(f => f.endsWith(ext));
for (const file of ['pdf.min.mjs','pdf.worker.min.mjs']) await copyFile(join('node_modules/pdfjs-dist/build',file),join(out,'vendor',file));
// Built-in decks' posters and backdrops ship beside the app, so they are cached for offline play too.
await mkdir(join(out,'art'),{recursive:true});
for (const file of await readdir('decks/art').catch(() => [])) if (/\.(webp|png|jpg)$/.test(file)) await copyFile(join('decks/art',file),join(out,'art',file));
for (const file of await readdir('public')) if (!/\.(js|css|html)$/.test(file) || file === 'sw.js') await copyFile(join('public',file),join(out,file));
const page = (await readFile('public/index.html','utf8')).replace('src="app.js"','src="'+named('.js')+'"').replace('href="style.css"','href="'+named('.css')+'"');
if (!page.includes(named('.js')) || !page.includes(named('.css'))) throw Error('index.html no longer names app.js and style.css.');
await writeFile(join(out,'index.html'),page);

// The service worker precaches every file, so an installed app opens without a network.
async function list(dir) {
  const entries = await readdir(dir,{withFileTypes:true});
  return (await Promise.all(entries.map(e => e.isDirectory() ? list(join(dir,e.name)) : [join(dir,e.name)]))).flat();
}
const files = (await list(out)).map(f => f.slice(out.length+1)).filter(f => f !== 'sw.js' && !f.endsWith('.map')).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(await readFile(join(out,f)));
const version = hash.digest('hex').slice(0,12);
const sw = (await readFile(join(out,'sw.js'),'utf8')).replace('__VERSION__',version).replace("'__FILES__'",JSON.stringify(['./',...files]));
await writeFile(join(out,'sw.js'),sw);
console.log('Built '+out+'/ ('+files.length+' files, version '+version+')');
