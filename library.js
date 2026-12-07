import {mkdirSync, readdirSync, readFileSync, writeFileSync, linkSync, unlinkSync, existsSync, renameSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

export const privateDir = '.local/decks';
const playsetHeadings = {Relationships:'Relationship', Needs:'Need', Objects:'Object', Locations:'Location'};
const engineHeadings = ['Positive outcomes','Negative outcomes','Positive aftermath','Negative aftermath'];
// A playset may also suggest opening Scenes.
const optionalHeading = 'Kickers';

export function parseDeck(markdown) {
  const lines = markdown.replace(/^\uFEFF/,'').split(/\r?\n/);
  let name, section;
  const sections = new Map();
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line) continue;
    const fail = message => { throw Error('Line '+(index+1)+': '+message); };
    if (!name) {
      if (!/^# \S/.test(line)) fail('Start the deck with # and its title.');
      name = line.slice(2).trim();
    } else if (line.startsWith('## ')) {
      section = line.slice(3).trim();
      if (!Object.hasOwn(playsetHeadings,section) && !engineHeadings.includes(section) && section !== optionalHeading) fail('Unknown section '+section);
      if (sections.has(section)) fail('Repeated section '+section);
      sections.set(section,[]);
    } else if (Object.hasOwn(playsetHeadings,section) && /^\s+Name: /.test(raw)) {
      const card = sections.get(section).at(-1);
      if (!card || card.backName) fail('Put one indented Name: line below its card.');
      card.backName = line.slice(6).trim();
    } else {
      if (!section || !/^- \S/.test(line)) fail('Use one - bullet per card beneath a ## section.');
      const text = line.slice(2).trim();
      sections.get(section).push(Object.hasOwn(playsetHeadings,section) ? {text} : text);
    }
  }
  if (!name || !sections.size) throw Error('The deck needs a title and card sections.');
  const playset = [...sections.keys()].some(k => Object.hasOwn(playsetHeadings,k));
  const expected = playset ? Object.keys(playsetHeadings) : engineHeadings;
  const kickers = playset ? sections.get(optionalHeading) : undefined;
  if (expected.some(k => !sections.has(k)) || sections.size !== expected.length + (kickers ? 1 : 0)) throw Error('Expected sections: '+expected.join(', '));
  if (playset) {
    const count = k => sections.get(k).length;
    if (count('Relationships')<5 || count('Needs')<2 || !count('Objects') || !count('Locations') || count('Locations')+count('Objects')<3) {
      throw Error('For 3–5 players, include 5 Relationships, 2 Needs, 1 Object, 1 Location and another Object or Location at minimum.');
    }
    const cards = [];
    for (const [heading,kind] of Object.entries(playsetHeadings)) {
      for (const card of sections.get(heading)) cards.push({id:String(cards.length+1),kind,...card});
    }
    return {name,type:'playset',cards,...(kickers?.length ? {kickers} : {})};
  }
  const outcomes=[], aftermath=[];
  for (const heading of engineHeadings) {
    const outcome = heading.endsWith('outcomes');
    const sign = heading.startsWith('Positive') ? 'positive':'negative';
    const values = sections.get(heading).map(line => {
      const match = line.match(/^(\d+)\s*\|\s*(\S.*)$/);
      if (!match || !Number.isSafeInteger(Number(match[1]))) throw Error(heading+': use a number | card text.');
      const value = Number(match[1]), text = match[2];
      if (outcome && (value<1 || value>5)) throw Error(heading+': use outcome values 1–5.');
      (outcome ? outcomes : aftermath).push(outcome ? {sign,value,text}:{sign,min:value,text});
      return value;
    });
    if (outcome && values.length < 10) throw Error(heading+' needs at least 10 cards.');
    if (!outcome && (!values.includes(0) || new Set(values).size !== values.length)) throw Error(heading+' needs unique thresholds including zero.');
  }
  return {name,type:'engine',outcomes,aftermath};
}

export function loadLibrary(local = privateDir) {
  const sets = new Map(), engines = new Map();
  function add(deck) {
    const collection = deck.type === 'engine' ? engines : sets;
    if (collection.has(deck.name)) throw Error('Duplicate '+deck.type+' title: '+deck.name);
    collection.set(deck.name,deck);
  }
  mkdirSync(local,{recursive:true});
  for (const dir of ['decks',local]) {
    for (const file of readdirSync(dir).filter(n=>n.endsWith('.md')).sort()) {
      try { add(parseDeck(readFileSync(join(dir,file),'utf8'))); }
      catch(e) { throw Error(join(dir,file)+': '+e.message); }
    }
  }
  return {sets,engines,add};
}

// Link the completed temporary file into place without replacing an existing deck.
export function installDeck(markdown,local = privateDir, {fromPDF = false} = {}) {
  const deck = parseDeck(markdown);
  const collection = loadLibrary(local)[deck.type === 'engine' ? 'engines':'sets'];
  const existing = collection.get(deck.name);
  const stem = deck.name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'') || 'deck';
  const path = join(local,deck.type+'-'+stem+'.md');
  if (existing) {
    if (JSON.stringify(existing) === JSON.stringify(deck)) return {deck,added:false};
    // Only upgrade a byte-for-byte copy of an earlier import of the same PDF, from before card backs or Kickers were read.
    const without = (text, names, kickers) => (names ? text.replace(/^  Name: .+\n/gm,'') : text).replace(kickers ? /\n## Kickers\n[\s\S]*$/ : '','');
    const earlier = [without(markdown,true,true),without(markdown,false,true),without(markdown,true,false)].filter(text => text !== markdown);
    if (!fromPDF || deck.type !== 'playset' || !existsSync(path) || !earlier.includes(readFileSync(path,'utf8'))) {
      throw Error('A different '+deck.type+' already uses the title “'+deck.name+'”. Rename your deck or edit its local file.');
    }
  }
  const temp = join(local,randomUUID()+'.tmp');
  writeFileSync(temp,markdown,{mode:0o600,flag:'wx'});
  if (existing) {
    try { renameSync(temp,path); } finally { if (existsSync(temp)) unlinkSync(temp); }
    return {deck,added:false,updated:true,path};
  }
  try { linkSync(temp,path); } finally { unlinkSync(temp); }
  return {deck,added:true,path};
}
