const playsetHeadings = {Relationships:'Relationship', Needs:'Need', Objects:'Object', Locations:'Location'};
const engineHeadings = ['Positive outcomes','Negative outcomes','Positive aftermath','Negative aftermath'];
// A playset may also suggest opening Scenes, and set its look on the shared screen.
const optionalHeading = 'Kickers';
const lookHeading = 'Look';
const lookKeys = {Poster:'poster', Backdrop:'backdrop', Background:'background', Text:'text', Accent:'accent'};
// Built-in decks name pictures shipped in art/. Imported decks can only point at https:// addresses.
const pictureAddress = /^(art\/[a-z0-9-]+\.(webp|png|jpg)|https:\/\/\S+)$/;
const colorValue = /^#[0-9a-f]{6}$/i;
// WCAG contrast. The shared screen is read from across a room, so text needs 7:1 and the accent 4.5:1.
function luminance(hex) {
  const [r,g,b] = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255).map(v => v <= .03928 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return .2126*r + .7152*g + .0722*b;
}
export function contrast(a, b) {
  const [light,dark] = [luminance(a),luminance(b)].sort((x,y) => y-x);
  return (light+.05)/(dark+.05);
}
function parseLook(lines) {
  const look = {};
  for (const line of lines) {
    const match = line.match(/^(\w+):\s*(\S.*)$/);
    const key = match && lookKeys[match[1]];
    if (!key) throw Error('Look: write each line as Poster, Backdrop, Background, Text or Accent, a colon, then its value.');
    if (look[key]) throw Error('Look: '+match[1]+' appears twice.');
    const value = match[2].trim();
    if (['poster','backdrop'].includes(key) && !pictureAddress.test(value)) throw Error('Look: '+match[1]+' needs an https:// address.');
    if (['background','text','accent'].includes(key) && !colorValue.test(value)) throw Error('Look: '+match[1]+' needs a color like #1a2038.');
    look[key] = value;
  }
  const colors = ['background','text','accent'].filter(k => look[k]);
  if (colors.length && !(look.background && look.text)) throw Error('Look: give both Background and Text, or neither.');
  if (look.background) {
    const ratio = contrast(look.text,look.background);
    if (ratio < 7) throw Error('Look: Text and Background contrast is '+ratio.toFixed(1)+':1. The shared screen needs at least 7:1 to read across a room.');
    if (look.accent && contrast(look.accent,look.background) < 4.5) throw Error('Look: Accent and Background contrast is '+contrast(look.accent,look.background).toFixed(1)+':1. It needs at least 4.5:1.');
  }
  return look;
}

export function parseDeck(markdown) {
  const lines = markdown.replace(/^\uFEFF/,'').split(/\r?\n/);
  let name, section, gap = true;
  const sections = new Map(), description = [];
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line) { gap = true; continue; }
    const fail = message => { throw Error('Line '+(index+1)+': '+message); };
    if (!name) {
      if (!/^# \S/.test(line)) fail('Start the deck with # and its title.');
      name = line.slice(2).trim();
    } else if (!section && !line.startsWith('## ') && !line.startsWith('- ')) {
      // Plain paragraphs between the title and the first section describe the deck. A blank line starts a new paragraph.
      if (gap) description.push(line); else description[description.length-1] += ' '+line;
    } else if (line.startsWith('## ')) {
      section = line.slice(3).trim();
      if (!Object.hasOwn(playsetHeadings,section) && !engineHeadings.includes(section) && section !== optionalHeading && section !== lookHeading) fail('Unknown section '+section);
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
    gap = false;
  }
  if (!name || !sections.size) throw Error('The deck needs a title and card sections.');
  const playset = [...sections.keys()].some(k => Object.hasOwn(playsetHeadings,k));
  const expected = playset ? Object.keys(playsetHeadings) : engineHeadings;
  const kickers = playset ? sections.get(optionalHeading) : undefined;
  const lookLines = playset ? sections.get(lookHeading) : undefined;
  if (expected.some(k => !sections.has(k)) || sections.size !== expected.length + (kickers ? 1 : 0) + (lookLines ? 1 : 0)) throw Error('Expected sections: '+expected.join(', '));
  const look = lookLines?.length ? parseLook(lookLines) : undefined;
  if (playset) {
    const count = k => sections.get(k).length;
    if (count('Relationships')<5 || count('Needs')<2 || !count('Objects') || !count('Locations') || count('Locations')+count('Objects')<3) {
      throw Error('For 3–5 players, include 5 Relationships, 2 Needs, 1 Object, 1 Location and another Object or Location at minimum.');
    }
    const cards = [];
    for (const [heading,kind] of Object.entries(playsetHeadings)) {
      for (const card of sections.get(heading)) cards.push({id:String(cards.length+1),kind,...card});
    }
    return {name,type:'playset',cards,...(kickers?.length ? {kickers} : {}),...(description.length ? {description} : {}),...(look && Object.keys(look).length ? {look} : {})};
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
  return {name,type:'engine',outcomes,aftermath,...(description.length ? {description} : {})};
}

// The decks a table can deal from. Built-in decks ship with the app; imported ones live with the host screen.
// preferredEngine and preferredRules are the shared screen's last imported or chosen ones. New tables start with them.
export const library = {sets:new Map(), engines:new Map(), builtIn:new Set(), preferredEngine:'', preferredRules:''};
const shelf = deck => deck.type === 'engine' ? library.engines : library.sets;

export function addBuiltIn(markdown) {
  const deck = parseDeck(markdown);
  if (shelf(deck).has(deck.name)) throw Error('Duplicate '+deck.type+' title: '+deck.name);
  shelf(deck).set(deck.name,deck);
  library.builtIn.add(deck.type+':'+deck.name);
  return deck;
}
// Importing a title again replaces the earlier import, so a fresh PDF conversion or an edited Markdown file takes effect.
export function installDeck(markdown) {
  const deck = parseDeck(markdown);
  check(!library.builtIn.has(deck.type+':'+deck.name),'A built-in '+deck.type+' already uses the title “'+deck.name+'”. Rename your deck.');
  check(!Object.values(deck.look ?? {}).some(v => v.startsWith('art/')),'Look: an imported deck’s pictures need https:// addresses.');
  const existing = shelf(deck).get(deck.name);
  if (existing && JSON.stringify(existing) === JSON.stringify(deck)) return {deck,added:false};
  shelf(deck).set(deck.name,deck);
  return {deck,added:!existing,updated:!!existing};
}
function check(ok,message) { if (!ok) throw Error(message); }
