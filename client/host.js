import builtInDecks from 'built-in-decks';
import {Tables} from '../table.js';
import {addBuiltIn, installDeck, library} from '../library.js';
import {sealer, relayUrl, RelayLink} from './channel.js';

const tableStore = 'badplan-tables';
const deckStore = 'badplan-decks';
const engineStore = 'badplan-engine';
const rulesStore = 'badplan-rules';
const read = (key,fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };

// The host screen is the game server. Its browser keeps the tables and the imported decks.
export const tables = new Tables({
  load:() => read(tableStore,{}),
  save:all => localStorage.setItem(tableStore,JSON.stringify(all)),
});

let shelved = false;
export function loadDecks() {
  if (shelved) return;
  shelved = true;
  for (const markdown of builtInDecks) addBuiltIn(markdown);
  for (const markdown of Object.values(read(deckStore,{}))) {
    try { installDeck(markdown); } catch {}
  }
  library.preferredEngine = read(engineStore,'');
  library.preferredRules = read(rulesStore,'');
}
function preferRules(rules) {
  if (!rules || rules === library.preferredRules) return;
  library.preferredRules = rules;
  localStorage.setItem(rulesStore,JSON.stringify(rules));
}
// New tables offer the Engine this screen imported or played with most recently.
function preferEngine(name) {
  if (!name || name === library.preferredEngine) return;
  library.preferredEngine = name;
  localStorage.setItem(engineStore,JSON.stringify(name));
}
// Purchased decks never leave this browser: phones only ever see the cards dealt to them.
export async function importDeck(file) {
  const name = file.name.toLowerCase();
  let markdown;
  if (name.endsWith('.md')) markdown = await file.text();
  else if (name.endsWith('.pdf')) {
    const [{convertPDF},pdfjs] = await Promise.all([import('./pdf-deck.js'),import(new URL('vendor/pdf.min.mjs',document.baseURI).href)]);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs',document.baseURI).href;
    markdown = await convertPDF(pdfjs,await file.arrayBuffer(),file.name);
  } else throw Error('Choose a deck PDF or Markdown file.');
  const result = installDeck(markdown);
  localStorage.setItem(deckStore,JSON.stringify({...read(deckStore,{}),[result.deck.type+':'+result.deck.name]:markdown}));
  if (result.deck.type === 'engine') preferEngine(result.deck.name);
  return result;
}

// Serve one table to phones through the relay. `onChange` runs whenever the table changes.
export async function hostTable(id,{base,onChange,onStatus}) {
  loadDecks();
  const table = tables.get(id);
  const sealed = await sealer(table.key);
  // Each connected phone and the seat token it last used.
  const peers = new Map();
  // Every message carries this build's id, so a phone left open on an older version can tell.
  const reply = async (peer,message) => link.send({to:peer,data:await sealed.seal(JSON.stringify({...message,build:__BUILD__}))});
  const push = peer => reply(peer,{state:tables.viewFor(id,peers.get(peer))});
  function changed() {
    for (const peer of peers.keys()) push(peer);
    onChange();
  }
  async function onMessage(m) {
    if (m.guests) return onStatus({online:true});
    if (m.left) return peers.delete(m.left);
    if (typeof m.from !== 'string' || typeof m.data !== 'string' || m.data.length > 16384) return;
    let request;
    try { request = JSON.parse(await sealed.open(m.data)); } catch { return; }
    if (!request || typeof request !== 'object') return;
    peers.set(m.from,typeof request.token === 'string' ? request.token : '');
    try {
      const result = tables.request(id,request);
      // An Engine picked in Options, or dealt with, becomes the screen's preference.
      if (result.changed) { const g = tables.get(id).game; preferEngine(g.engineDeck?.name ?? g.options?.engine); preferRules(g.rules ?? g.options?.rules); }
      if (result.reply.token) peers.set(m.from,result.reply.token);
      await reply(m.from,{n:request.n,reply:result.reply});
      if (result.changed) changed();
    } catch (e) { await reply(m.from,{n:request.n,error:e.message}); }
  }
  // The relay lists the phones again after a reconnect, and they ask for the table afresh.
  const status = s => { if (!s.online) peers.clear(); onStatus(s); };
  const link = new RelayLink({url:relayUrl(base,id),hello:{hello:'host',secret:table.secret},onMessage,onStatus:status});
  return {
    key:table.key,
    view:() => tables.hostView(id),
    seatCode:seat => tables.hostSeatCode(id,seat),
    // Decks imported mid-lobby should reach the host phone's picker.
    changed,
    wake:() => link.wake(),
  };
}
