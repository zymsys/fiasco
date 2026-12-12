// Renders the built-in decks' posters and backdrops from scripts/art-briefs.json.
// Needs draw-things-cli with FLUX.2 klein 4B (Apache 2.0, so the images can ship) and cwebp.
//
//   node scripts/make-art.js [--masters <dir>] [--only <slug,slug>] [--seed <n>] [--force] [--nice] [--reconvert]
//
// --reconvert makes the WebP copies again from existing masters, without rendering.
//
// --nice renders at background priority. On some machines that makes the renderer's Metal depalettize step crash every time.
// Renders one at a time: a second concurrent Metal job can crash the renderer. PNG masters go to --masters
// (default .art-masters/, ignored by git), and compressed WebP copies to decks/art/.
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i+1] : undefined; };
const masters = option('--masters') || '.art-masters';
const only = option('--only')?.split(',');
const seed = option('--seed') || '7';
const force = args.includes('--force');
const nice = args.includes('--nice');
const reconvert = args.includes('--reconvert');
const model = 'flux_2_klein_4b_q6p.ckpt';
const {decks} = JSON.parse(readFileSync('scripts/art-briefs.json','utf8'));
mkdirSync(masters,{recursive:true});
mkdirSync('decks/art',{recursive:true});

const style = 'vintage 1970s screen-printed movie poster illustration, full bleed edge to edge, no border, no frame, no paper edge, no text, no letters, no words, no title, no logo';
const prompts = {
  poster: (d) => `${style}. ${d.poster}. Limited palette of ${d.palette}, bold flat shapes, halftone grain. The upper third is calm, dark, empty sky or wall, leaving room for a title.`,
  // Asking for an empty left half gets a split panel, so ask for one continuous scene that falls into shadow on the left.
  backdrop: (d) => `Wide cinematic establishing shot, ${style}, one single continuous scene, no panels, no split, no dividing line, no people in the foreground. ${d.backdrop}. The main subject stands off-center to the right; the scene falls gradually into deep shadow toward the left edge. Limited palette of ${d.palette}, flat shapes, halftone grain, dim and moody night lighting.`,
};
const sizes = {poster:[768,1152], backdrop:[1344,768]};
// The model often paints a paper margin whatever the prompt says, so trim about 4% from every edge.
const crops = {poster:[32,48,704,1056], backdrop:[56,32,1232,704]};

let failed = 0;
for (const [slug,deck] of Object.entries(decks)) {
  if (only && !only.includes(slug)) continue;
  for (const kind of ['poster','backdrop']) {
    const png = join(masters,slug+'-'+kind+'.png');
    const webp = join('decks/art',slug+'-'+kind+'.webp');
    if (!force && !reconvert && existsSync(webp)) continue;
    const [width,height] = sizes[kind];
    let ok = reconvert && existsSync(png);
    if (reconvert && !ok) continue;
    for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
      const r = spawnSync(nice ? 'taskpolicy' : 'draw-things-cli',[...(nice ? ['-b','draw-things-cli'] : []),'generate','--model',model,'--seed',seed,'--width',String(width),'--height',String(height),'--output',png,'--prompt',prompts[kind](deck)],{encoding:'utf8'});
      ok = r.status === 0 && existsSync(png);
      if (!ok) console.error(slug+' '+kind+': attempt '+attempt+' failed. '+(r.stderr || '').slice(-160));
    }
    if (!ok) { failed++; continue; }
    const c = spawnSync('cwebp',['-quiet','-crop',...crops[kind].map(String),'-q',kind === 'poster' ? '78' : '70','-resize',kind === 'poster' ? '600' : '1600','0',png,'-o',webp]);
    if (c.status !== 0) { failed++; console.error(slug+' '+kind+': cwebp failed'); continue; }
    console.log('made '+webp);
  }
}
if (failed) { console.error(failed+' image(s) failed.'); process.exit(1); }
