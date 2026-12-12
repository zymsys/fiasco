// Checks a playset or Engine deck for the problems the simulated playtests kept finding.
// It parses the deck with the app's own parser, then prints warnings to judge by eye. A warning is a prompt to look, not a rule.
//
//   node .claude/skills/write-playset/scripts/check-deck.js <deck.md> [more decks…]
//
// Exits 1 if any deck fails to parse.
import {existsSync, readFileSync} from 'node:fs';
import {basename, join, resolve} from 'node:path';
import {parseDeck, contrast} from '../../../../library.js';

const root = resolve(import.meta.dirname,'..','..','..','..');
// Words that stopped North American players in the playtests ("in your boot" was read as footwear).
const british = /\b(boot|petrol|lorry|queue|holiday|motorway|tyre|pavement|flat|lift|mobile|car park|nappy|biscuit|jumper|trainers|rubbish|bin)\b/i;
// Cards that point at something nobody has written: newcomers hold them and play something else.
// (“TO KEEP A SECRET” is a fine Need heading; it's “…about what really happened” that leaves the blank.)
const blanks = /\b(what (really )?happened|the same lie|the letter|the incident|the anomaly|one peculiar|about last night|another lie)\b/i;
// Titles on Objects are the house scheme (“Doc Cheesecake”). They clash only when the deck's own cards hand out that job:
// one table had a Doc who was the therapist and a Counsellor who was a lawyer.
const jobs = /^(?:the )?(doc|doctor|captain|lieutenant|sergeant|professor|sheriff|judge|nurse|coach|chief|boss|dentist|counsel(?:l)?or|warden|inspector)\b/i;

function checkPlayset(deck, text) {
  const notes = [];
  const kinds = ['Relationship','Need','Object','Location'];
  const counts = Object.fromEntries(kinds.map(k => [k,deck.cards.filter(c => c.kind === k).length]));
  notes.push('Cards: '+kinds.map(k => counts[k]+' '+k+'s').join(', ')+'. The built-in decks use 18, 18, 12, 12; the official ones 18, 13, 9, 9.');
  if (!deck.description?.length) notes.push('WARN No description. Name the premise, a deadline and the tone in it.');
  else {
    const about = deck.description.join(' ');
    if (!/\b(tone|keep (it|the)|decide together|agree (on )?how|how (dark|scary|wholesome|cruel|outrageous|frightening)|comic|comedy|cartoon\w*|caper|tall tale|PG|nobody (is|gets) (badly )?hurt|send up|petty is good|romance is optional|try not to)\b/i.test(about))
      notes.push('WARN The description has no line about tone. Tables without one had to invent limits mid-game.');
    if (!/\b(tonight|tomorrow|by (the )?(morning|noon|midnight|dawn|new moon|full moon|friday|saturday|sunday)|on (monday|tuesday|wednesday|thursday|friday|saturday|sunday)|at (dawn|midnight|nine|noon)|(in )?(\w+ )?(days|hours) (until|left|from now)|in (\w+ )?(days|hours)|deadline|before)\b/i.test(about))
      notes.push('WARN No deadline in the description. Decks with a fixed time paced themselves.');
    if (/^(decide|choose|first decide)\b/im.test(deck.description[0]))
      notes.push('WARN The description opens by asking the table to decide something. Ask after setup, with examples.');
    // Anchors: people, places and events named in the description should be on at least three cards, or they never reach the table.
    // An anchor is a run of capitalized words that doesn't start a sentence (titles such as Mrs. don't end one; hyphenated words count
    // as one).
    const plain = about.replace(/\b(Mr|Mrs|Ms|Dr|St|Mt)\./g,'$1');
    const word = '[A-Z][a-z’\']+(?:-[A-Za-z]+)*';
    const names = [...new Set([...plain.matchAll(new RegExp('(?<![.!?]\\s)(?<!^)\\b('+word+'(?: '+word+')*)','g'))].map(m => m[1].replace(/[’']s$/,'')))]
      .filter(n => !/^(The|A|An|Play|Keep|Decide|Nobody|Everyone|Whatever|Unless|Once|Invent|Name|If|You|Your|It|This|In|On|At|And|But|Or|Christmas|Friday|Saturday|Sunday|Monday|Tuesday|Wednesday|Thursday)$/.test(n));
    // A card mentions an anchor if it has the whole name or any distinctive word of it (“the Golden Capes” for “Golden Cape Awards”).
    const mentions = (text, name) => text.includes(name) || name.split(' ').some(w => w.length >= 5 && new RegExp('\\b'+w+'\\b','i').test(text));
    for (const name of names) {
      const hits = deck.cards.filter(c => mentions(c.text+' '+(c.backName ?? ''),name)).length + (deck.kickers ?? []).filter(k => mentions(k,name)).length;
      if (hits < 3) notes.push('WARN “'+name+'” is in the description but on only '+hits+' card'+(hits === 1 ? '' : 's')+' or Kickers. Anchors need three or more, or cut them.');
    }
  }
  const kickers = deck.kickers?.length ?? 0;
  if (!kickers) notes.push('WARN No Kickers. Five suggested opening scenes help first-timers.');
  else if (kickers > 6) notes.push('WARN '+kickers+' Kickers. Tables found more than five too long to read aloud.');
  for (const k of deck.kickers ?? []) if (!/\?\s*$/.test(k)) notes.push('WARN Kicker does not end on a question: “'+k+'”');
  for (const c of deck.cards) {
    const say = msg => notes.push('WARN '+c.kind+' “'+c.text+'”: '+msg);
    if (c.text.length > 110) say('long ('+c.text.length+' characters, counting the heading). Phones show it in full; aim for under 100.');
    if (british.test(c.text)) say('word that tripped North American players: “'+c.text.match(british)[0]+'”.');
    if (blanks.test(c.text)) say('points at something unwritten (“'+c.text.match(blanks)[0]+'”). Fill the blank.');
    if (c.kind === 'Need' && !/^[A-Z][A-Z’' ]+ …/.test(c.text)) say('Needs read “TO GET EVEN …with whom, or by when”, a heading in capitals then an ellipsis.');
    if (c.kind === 'Relationship' && (c.text.match(/\b(they|them|their)\b/gi) ?? []).length >= 2) say('more than one they/them. Check it has only one reading.');
    if (!c.backName) say('no Name: line on the card back.');
    else if (jobs.test(c.backName)) {
      const job = c.backName.match(jobs)[1].toLowerCase().replace(/^doc$/,'doctor');
      const holders = deck.cards.filter(o => o !== c && new RegExp('\\b'+job+'s?\\b','i').test(o.text));
      if (holders.length) say('the name “'+c.backName+'” is also a job these cards hand out (“'+holders[0].text+'”), so a player may get it as a nickname while someone else holds the job.');
    }
  }
  // Names that rhyme or repeat are hard to tell apart aloud.
  const backs = deck.cards.map(c => c.backName).filter(Boolean);
  const seen = new Map();
  for (const n of backs) seen.set(n.toLowerCase(), (seen.get(n.toLowerCase()) ?? 0) + 1);
  for (const [n,count] of seen) if (count > 1) notes.push('WARN The name “'+n+'” is on '+count+' cards.');
  const firsts = deck.cards.filter(c => c.kind === 'Need' && c.backName && !c.backName.includes(' ')).map(c => c.backName);
  for (let i = 0; i < firsts.length; i++) for (let j = i+1; j < firsts.length; j++) {
    const [a,b] = [firsts[i].toLowerCase(), firsts[j].toLowerCase()];
    if (a.length > 2 && b.length > 2 && a.slice(-3) === b.slice(-3)) notes.push('WARN First names “'+firsts[i]+'” and “'+firsts[j]+'” rhyme.');
  }
  if (deck.look) {
    for (const key of ['poster','backdrop']) {
      const src = deck.look[key];
      if (src?.startsWith('art/') && !existsSync(join(root,'decks',src))) notes.push('WARN '+key+' '+src+' is not in decks/art/. Render it with scripts/make-art.js.');
    }
    if (deck.look.background) notes.push('Look: text '+contrast(deck.look.text,deck.look.background).toFixed(1)+':1'+(deck.look.accent ? ', accent '+contrast(deck.look.accent,deck.look.background).toFixed(1)+':1' : '')+' against the background.');
  } else notes.push('Note: no ## Look section, so the shared screen uses the house colors and the deck has no poster. Fine for a draft or a personal import.');
  return notes;
}

function checkEngine(deck) {
  const notes = [];
  for (const sign of ['positive','negative']) {
    const cards = deck.outcomes.filter(c => c.sign === sign);
    const byValue = [1,2,3,4,5].map(v => cards.filter(c => c.value === v).length);
    notes.push(sign+' outcomes: '+cards.length+' (values 1–5: '+byValue.join(', ')+'). Five players put 10 of each into play, so 20 gives each game different Tilts.');
    for (const c of cards) {
      if (/\b(phone|police|car|email|internet|gun)\b/i.test(c.text)) notes.push('WARN '+sign+' “'+c.text+'”: names something that not every setting has (an Odyssey, a starship, a fairy tale).');
      if (c.text.length > 90) notes.push('WARN '+sign+' “'+c.text+'”: long for a Tilt read across the room.');
    }
    const ends = deck.aftermath.filter(c => c.sign === sign).sort((a,b) => a.min-b.min);
    notes.push(sign+' aftermath thresholds: '+ends.map(c => c.min).join(', ')+'. Four outcomes each put about half the table within four of zero.');
    for (const c of ends) if (!/\?\s*$/.test(c.text)) notes.push('WARN '+sign+' aftermath '+c.min+' does not end on a question for the player.');
  }
  return notes;
}

let failed = false;
for (const file of process.argv.slice(2)) {
  const text = readFileSync(file,'utf8');
  console.log('\n== '+basename(file));
  let deck;
  try { deck = parseDeck(text); }
  catch (error) { console.log('ERROR '+error.message); failed = true; continue; }
  console.log(deck.type === 'playset' ? 'Playset “'+deck.name+'”' : 'Engine “'+deck.name+'”');
  for (const note of deck.type === 'playset' ? checkPlayset(deck,text) : checkEngine(deck)) console.log(note);
}
if (failed) process.exitCode = 1;
