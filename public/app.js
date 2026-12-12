import QRCode from 'qrcode';
import {hostTable, importDeck, tables} from '../client/host.js';
import {joinTable} from '../client/guest.js';
import {helpPage, wireHelp} from '../client/help.js';

// Every screen is the same page. The #fragment picks it: #screen/<table> for the shared screen (older links say #tv),
// #join/<table>[/k/<key>][/seat/<code>] for a phone. The key and code never reach a server.
const parts = location.hash.slice(1).split('/');
const role = ['screen','tv'].includes(parts[0]) ? 'tv' : parts[0] === 'join' ? 'join' : '';
const id = /^[a-f0-9]{32}$/.test(parts[1]) ? parts[1] : '';
const tv = role === 'tv';
const field = name => { const i = parts.indexOf(name,2); return i > 0 ? parts[i+1] || '' : ''; };
// Moving between help sections only scrolls. Any other change of screen starts the page afresh.
const helpSection = hash => hash.match(/^#help(?:\/([a-z]+))?$/);
window.addEventListener('hashchange',() => {
  const section = helpSection(location.hash);
  if (section && parts[0] === 'help') document.getElementById(section[1] || 'app')?.scrollIntoView();
  else location.reload();
});
// The local server sets config.json: a LAN address for invites and no encryption. The hosted site has none.
const config = await fetch('config.json',{cache:'no-store'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
const base = new URL('./',location.href).href;
const joinBase = config.joinBase || base;
if ('serviceWorker' in navigator && !config.lan) {
  // A page already running from the cache keeps the old build until it reloads. When a new build takes over, offer the reload
  // rather than forcing it: the table is saved, but nobody wants the screen to jump in the middle of a scene.
  const cached = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',() => { if (cached) document.querySelector('#update').hidden = false; });
  navigator.serviceWorker.register('sw.js').then(reg => {
    // A shared screen can stay open all evening, so check for a new build now and then, not only when the page opens.
    setInterval(() => reg.update().catch(() => {}),30*60*1000);
    document.addEventListener('visibilitychange',() => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
document.querySelector('#update').addEventListener('click',() => location.reload());
const app = document.querySelector('#app');
const error = document.querySelector('#error');
const notice = document.querySelector('#notice');
const live = document.querySelector('#live');
const titlecard = document.querySelector('#titlecard');
document.documentElement.classList.toggle('tv',tv);
let state, selected, aim = null, preview = '', lastSpotlight = '', busy = false, reading = false;
let importStatus = '', rejoin = null, lastEvent = null, lastCue = '', lastEra, noticeTimer, cardTimer, conn, invite = '', inviteQR = '';
const storageKey = 'badplan-seat-'+id;
const keyStore = 'badplan-key-'+id;
// An invite carries the table's encryption key, and a host-issued rejoin link adds a one-use seat code.
// The phone keeps the key and clears both from the address bar.
const claimCode = role === 'join' ? field('seat') : '';
if (role === 'join' && id) {
  if (field('k')) localStorage.setItem(keyStore,field('k'));
  if (parts.length > 2) history.replaceState(null,'','#join/'+id);
}
const joinLink = (key,code) => joinBase+'#join/'+id+(key ? '/k/'+key : '')+(code ? '/seat/'+code : '');
const qr = text => QRCode.toString(text,{type:'svg',margin:4}).then(svg => 'data:image/svg+xml,'+encodeURIComponent(svg));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn = (type,label,props={},cls='',aria='') => '<button class="'+cls+'"'+(aria ? ' aria-label="'+esc(aria)+'"':'')+' data-command="'+esc(JSON.stringify({type,...props}))+'">'+esc(label)+'</button>';
const actions = (...buttons) => '<div class="actions">'+buttons.join('')+'</div>';
// The heading takes focus when a control disappears, so keyboard and screen reader users land on the new step.
const heading = (phase,title,help='',byline='') => (cue() ? '<p class="cue">Your move</p>':'')+'<p class="stage">'+esc(phase)+'</p><h1 tabindex="-1">'+esc(title)+'</h1>'+
  (byline ? '<p class="byline">'+esc(byline)+'</p>':'')+'<p class="lead">'+esc(help)+'</p>';
// A deck's poster, titled in type in its own colors. Relative addresses are pictures that ship with the app.
const posterHTML = (title,p,cls='') => !p?.src ? '' : '<figure class="poster '+cls+'" style="'+(p.background ? '--pb:'+esc(p.background)+';':'')+(p.text ? '--pt:'+esc(p.text):'')+'"><img alt="" src="'+esc(new URL(p.src,base).href)+'" loading="lazy"><figcaption>'+esc(title)+'</figcaption></figure>';
const lookPoster = (cls='') => state.look?.poster ? posterHTML(state.playset,{src:state.look.poster,text:state.look.text,background:state.look.background},cls) : '';
// Dress the shared screen in the dealt playset's colors and backdrop. Phones keep the house colors.
let dressed = '';
function dress(look) {
  const root = document.documentElement, key = tv && look ? JSON.stringify(look) : '';
  if (key === dressed) return;
  dressed = key;
  for (const v of ['--night','--paper','--gold','--backdrop']) root.style.removeProperty(v);
  root.classList.toggle('themed',!!key && !!look.background);
  root.classList.toggle('backdrop',!!key && !!look.backdrop);
  if (!key) return;
  if (look.background) { root.style.setProperty('--night',look.background); root.style.setProperty('--paper',look.text); }
  if (look.accent) root.style.setProperty('--gold',look.accent);
  if (look.backdrop) root.style.setProperty('--backdrop','url('+JSON.stringify(new URL(look.backdrop,base).href)+')');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',look.background || '#1a2038');
}
const form = (type,content,label) => '<form data-type="'+type+'">'+content+'<button>'+label+'</button></form>';
const nameField = (label,value='') => '<label>'+label+'<input name="name" required maxlength="40" autocomplete="off" value="'+esc(value)+'"></label>';
const player = i => state.players[i]?.character || state.players[i]?.name || '';
const actor = i => state.players[i]?.character ? 'Played by '+state.players[i].name : '';
const list = items => items.length < 3 ? items.join(' and ') : items.slice(0,-1).join(', ')+' and '+items.at(-1);
const pair = i => player(i)+' & '+player((i+1)%state.players.length);
const sign = s => s === 'positive' ? 'Positive':'Negative';
const signs = ['positive','negative'];
const act = () => state.round > 2 ? 'Act Two':'Act One';
const actRound = () => state.round > 2 ? state.round-2 : state.round;
// Totals use the rulebook’s names. “Negative 10” would read as a bad ending, and red 10 is a great one.
const score = e => e.score ? (e.score > 0 ? 'Blue ':'Red ')+Math.abs(e.score) : 'Zero';
const totals = 'Blue totals come from positive outcomes and red totals from negative ones. In either color, a bigger number is a better ending.';
const active = () => !tv && state.turn === state.seat;
// Who the group is waiting for, by name. Nobody hosts, so every step that needs the group says who hasn't agreed yet.
const waitingOn = seats => seats.length ? 'Waiting on '+list(seats.map(i=>state.players[i].name))+'.' : '';
const me = () => state.players[state.seat];
// What this player has to do right now, if anything. It drives the badge, the tab title, and the spoken prompt.
function cue() {
  const s = state;
  if (tv || !s || s.seat < 0 || s.paused) return '';
  const mine = s.turn === s.seat;
  switch (s.phase) {
    case 'relationships': case 'details': return mine ? 'It’s your turn to place a card.':'';
    case 'lobby': return s.players[s.seat].ready ? '' : s.spotlight && s.players.length >= 3 ? 'Tap I’m in when you’re happy with what’s on the screen.' : '';
    case 'characters': return !s.players[s.seat].character ? 'Name your character.' : !s.players[s.seat].ready ? 'Say you’re ready when your name is set.':'';
    case 'scene':
      if (s.drawn) return mine ? 'Play out your scene, then call the cut.':'';
      if (!s.mode) return mine ? 'It’s your scene. Choose Establish or Resolve.':'';
      if (s.mode === 'Resolve') return mine ? 'Choose your outcome.':'';
      return mine ? '' : s.split ? 'The group is split. Talk it over until everyone agrees.' : s.myVote ? '':'Choose how the scene ends.';
    case 'break': return s.plan[s.seat] ? '' : 'Choose what happens next.';
    case 'tilt': return s.choices.some(o=>o.seats.includes(s.seat)) ? 'Choose a Tilt.':'';
    case 'judgment': return mine ? 'It’s your turn in Judgment.':'';
    case 'epilogue': return !s.done && s.endings[s.shown].seat === s.seat ? 'Reveal your ending.':'';
  }
  return '';
}
// In the lobby you move yourself around the circle, and can remove anyone who hasn’t agreed to a playset. Removing asks first.
function seatTools(i) {
  const p = state.players[i], last = state.players.length-1;
  if (i === state.seat) return (i > 0 ? btn('move','Earlier',{by:-1},'secondary small','Move yourself earlier'):'')+(i < last ? btn('move','Later',{by:1},'secondary small','Move yourself later'):'')+
    btn('remove','Leave',{who:i,confirm:'Leave this table?'},'secondary small');
  return p.ready ? '' : btn('remove','Remove',{who:i,confirm:'Remove '+p.name+' from the game?'},'secondary small','Remove '+p.name);
}
const mark = p => p.ready ? ' <span class="in">'+(state.phase === 'lobby' ? 'Agreed' : 'Ready')+'</span>' : '';
const roster = () => '<ol class="roster">'+state.players.map((p,i)=>'<li><span>'+esc(p.name)+(state.phase === 'lobby' && p.pick ? ' <span class="muted">· '+esc(p.pick)+'</span>':'')+mark(p)+'</span>'+
  (tv || state.seat < 0 ? '' : '<span class="seat-tools">'+seatTools(i)+'</span>')+'</li>').join('')+'</ol>';
const optionsLine = o => o.engine+' · '+(o.rules === 'badplan' ? 'Bad Plan rules' : 'Classic rules');
// Where the group stands: who agreed to what, and who hasn't agreed yet. Agreement must be unanimous.
function lobbyStatus() {
  const s = state, n = s.players.length;
  if (n < 3) return 'Bad Plan needs 3 to 5 players. '+(n ? 'Waiting for '+(3-n)+' more.' : 'Waiting for the first player.');
  if (!s.spotlight && !s.players.some(p=>p.ready)) return 'Tap a poster on your phone to put it on the screen.';
  const picks = [...new Set(s.players.map(p=>p.pick).filter(Boolean))];
  const out = waitingOn(s.players.flatMap((p,i)=>p.ready ? [] : [i])).replace('.',' to agree.');
  if (picks.length > 1) return 'Not agreed yet: '+picks.map(d=>d+' ('+list(s.players.filter(p=>p.pick === d).map(p=>p.name))+')').join(', ')+'. '+out;
  return (picks.length ? 'Agreed on '+picks[0]+': '+list(s.players.filter(p=>p.ready).map(p=>p.name))+'. ' : '')+out;
}
// A playset tile: its poster (or title), with the names of whoever is in on it.
function deckTile(d, command) {
  const fans = state.players.filter(p=>p.pick === d.name);
  const face = d.poster ? posterHTML(d.name,d.poster) : '<span class="plain-tile">'+esc(d.name)+'</span>';
  const onScreen = tv ? (preview || state.spotlight) === d.name : state.spotlight === d.name;
  const mine = !tv && me()?.pick === d.name;
  return '<li><button class="tile'+(onScreen ? ' chosen':'')+(mine ? ' voted':'')+'" data-command="'+esc(JSON.stringify(command))+'" aria-pressed="'+onScreen+'"'+(onScreen && !tv ? ' aria-describedby="on-screen"':'')+'>'+face+'</button>'+
    (fans.length ? '<p class="fans">'+fans.map(p=>esc(p.name)+' ✓').join(', ')+'</p>':'')+'</li>';
}
function lobby() {
  const s = state, count = s.players.length;
  const cast = '<section class="panel"><h2>Cast · '+count+' / 5</h2>'+roster()+'</section>';
  if (tv) {
    // One screen, no scrolling: the code and the cast on the left, so late arrivals can still join, and the posters
    // everyone is already tapping on the right. The shared screen has no player behind it: tapping a poster previews it.
    // A playset put on the screen from a phone takes the stage from whatever the screen was previewing.
    if (s.spotlight !== lastSpotlight) { lastSpotlight = s.spotlight; preview = ''; }
    const shown = s.decks.find(d=>d.name === (preview || s.spotlight));
    const fans = name => s.players.filter(p=>p.pick === name);
    const wanted = s.decks.filter(d=>d !== shown && fans(d.name).length);
    const others = (title,decks,cls='') => decks.length ? '<h2 class="also">'+title+'</h2><ul class="strip '+cls+'">'+decks.map(d=>deckTile(d,{type:'preview',name:d.name})).join('')+'</ul>' : '';
    const wall = !shown ? '<ul>'+s.decks.map(d=>deckTile(d,{type:'preview',name:d.name})).join('')+'</ul>' :
      '<div class="feature">'+(shown.poster ? posterHTML(shown.name,shown.poster) : '')+'<div><h2>'+esc(shown.name)+'</h2>'+
      '<p class="fans">'+(fans(shown.name).length ? 'Agreed: '+esc(list(fans(shown.name).map(p=>p.name))) : 'Nobody has agreed yet. Tap I’m in on your phone.')+'</p>'+
      shown.about.map(p=>'<p>'+esc(p)+'</p>').join('')+(preview ? actions(btn('preview','Back',{name:''},'secondary')) : '')+
      others('Others agreed to',wanted)+(wanted.length ? '' : others('Now showing',s.decks.filter(d=>d !== shown),'teaser'))+'</div></div>';
    return '<div class="tvlobby" data-n="'+count+'"><div class="top">'+heading('Casting call','Take a seat, pick a playset.')+'<p class="status">'+esc(lobbyStatus())+'</p></div>'+
      '<aside><figure class="ticket"><img alt="Scan to join this table" src="'+esc(inviteQR)+'"><figcaption><strong>Join this table</strong><br>'+
      (config.lan ? 'Join this Wi-Fi first.' : 'Scan with your phone, or copy the invite into your group chat.')+'</figcaption></figure>'+
      actions(btn('copyInvite','Copy invite link',{},'secondary'))+'<h2>Cast · '+count+' / 5</h2>'+roster()+'</aside>'+
      '<section class="wall'+(shown ? ' featuring':'')+'" aria-label="Playsets">'+wall+'</section></div>';
  }
  if (s.seat < 0) return heading('Casting call','Take a seat.','Neighbors in the list share a relationship. Everyone picks a playset together once they join.')+form('join',nameField('Your name'),'Join table')+cast;
  // Every phone shows what's on the shared screen, with one button to agree to it.
  const mine = me(), o = s.options, shown = s.decks.find(d=>d.name === s.spotlight);
  const inHere = mine.ready && mine.pick === s.spotlight;
  // It stays pinned to the top while the posters scroll beneath, and its height never changes, so a new playset going up
  // doesn't move the list under someone's thumb.
  const choice = '<section class="dock" id="on-screen" aria-label="On the shared screen">'+(shown ?
    '<div class="dock-head"><div><p class="stage">On the screen</p><h2>'+esc(shown.name)+'</h2></div>'+
    (inHere ? '<p class="in-now">✓ I’m in</p>'+btn('ready','Take it back',{on:false},'secondary small') :
      btn('ready',mine.ready ? 'Move my vote here' : 'I’m in',{on:true,playset:shown.name,engine:o.engine,rules:o.rules}))+'</div>'+
    '<div class="dock-about" tabindex="0" aria-label="About '+esc(shown.name)+'">'+(mine.ready && !inHere ? '<p class="muted">You agreed to '+esc(mine.pick)+'.</p>' : '')+shown.about.map(p=>'<p>'+esc(p)+'</p>').join('')+'</div>' :
    '<div class="dock-about"><p>Tap a poster to put it on the shared screen, so everyone can read about it. Then tap I’m in if you want to play it.</p></div>')+'</section>';
  const opts = '<details id="options"><summary>Options · '+esc(optionsLine(o))+'</summary><p class="muted">Changing these asks everyone to agree again.</p>'+
    '<label>Engine<select id="opt-engine">'+s.engines.map(n=>'<option'+(n === o.engine ? ' selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>'+
    '<label>Rules<select id="opt-rules"><option value="classic"'+(o.rules === 'classic' ? ' selected':'')+'>Classic</option><option value="badplan"'+(o.rules === 'badplan' ? ' selected':'')+'>Bad Plan</option></select></label>'+
    '<p class="muted">Classic plays the card edition as printed. Bad Plan aims each Tilt at a pair, adds a Need for Act Two and keeps the playset’s description on screen. <a href="#help/rules" target="_blank">More</a></p></details>';
  return heading('Casting call','You’re in, '+player(s.seat)+'.','Tap a poster to put it on the shared screen. The cards are dealt when everyone is in on the same playset, and anyone can hold out for something else.')+
    '<p class="status">'+esc(lobbyStatus())+'</p>'+opts+choice+
    '<section class="panel"><h2>Playsets</h2><ul class="tiles">'+s.decks.map(d=>deckTile(d,{type:'show',playset:d.name})).join('')+'</ul></section>'+cast+
    (s.previous ? recapPanel(s.previous,'Last game: '+esc(s.previous.playset)) : '');
}
const inPlay = () => ['scene','break','tilt','judgment','epilogue'].includes(state.phase);
const stacks = p => inPlay() ? '<span class="stacks"><span class="chip positive">'+p.positive+' positive</span><span class="chip negative">'+p.negative+' negative</span></span>':'';
const bond = (i,label,spot,style='') => {
  const e = state.edges[i];
  // Under Bad Plan rules, the Act Two Need and any twist aimed at this pair travel with it.
  const extra = (state.extraNeed?.edge === i ? '<small class="twist">Act Two Need · '+esc(state.extraNeed.text)+'</small>':'')+
    state.tilt.filter(c=>c.edge === i).map(c=>'<small class="twist">Tilt · '+esc(c.text)+'</small>').join('');
  return '<li class="bond'+(spot ? ' spot':'')+'"'+style+'>'+label+'<div>'+esc(e.relationship?.text || 'Open relationship')+'</div>'+(e.detail ? '<small>'+esc(e.detail.kind)+' · '+esc(e.detail.text)+'</small>':'')+extra+'</li>';
};
// The circle, in reading order: each player, then the relationship they share with the next one. The last one wraps around to the first.
// A wide shared screen lays the same list out as a real circle: players around the edge, each relationship on the line between its two players.
// Points on an oval, as percentages of the board. The board is usually a little taller than it is wide.
const point = (k,n,scale=1) => { const a = 2*Math.PI*k/n - Math.PI/2; return [50+40*scale*Math.cos(a),50+42*scale*Math.sin(a)]; };
const place = ([x,y]) => ' style="--x:'+x.toFixed(1)+'%;--y:'+y.toFixed(1)+'%"';
function ring() {
  const n = state.players.length, t = state.turn;
  const spot = ['scene','judgment'].includes(state.phase) ? t : -1;
  const lit = state.phase === 'scene' ? [t,(t+n-1)%n] : [];
  const seats = state.players.map((_,i)=>point(i,n));
  // Relationships sit on an inner oval, between their two players, so they clear the seats.
  const bonds = state.players.map((_,i)=>point(i+.5,n,n > 4 ? .6 : .64));
  const lines = tv ? '<svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+seats.map(([x,y],i)=>{
    const [x2,y2] = seats[(i+1)%n];
    return '<line'+(lit.includes(i) ? ' class="spot"':'')+' x1="'+x.toFixed(1)+'" y1="'+y.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'"/>';
  }).join('')+'</svg>' : '';
  return lines+'<ol class="ring" data-n="'+n+'">'+state.players.map((p,i)=>'<li class="seat'+(i === spot ? ' spot':'')+'"'+place(seats[i])+'><strong>'+esc(player(i))+'</strong>'+(p.character ? ' <span>'+esc(p.name)+'</span>':'')+
    (i === spot ? ' <em class="tag">In the spotlight</em>':'')+stacks(p)+'</li>'+
    bond(i,i === n-1 ? '<strong class="back">'+esc(pair(i))+', back around</strong>' : '<span class="sr">'+esc(pair(i))+': </span>',lit.includes(i),place(bonds[i]))).join('')+'</ol>';
}
// The shared screen always shows the table. Nobody is at that computer to open it during a scene.
function board() {
  if (tv) return '<section class="table" aria-label="The table">'+ring()+'</section>';
  return '<details id="board"><summary>The whole table</summary>'+ring()+'</details>';
}
function yours() {
  const n = state.players.length, me = state.seat;
  const other = edge => edge === me ? (me+1)%n : edge;
  return '<section class="panel"><h2>Your relationships</h2><ul class="pairs">'+[(me+n-1)%n,me].map(edge=>bond(edge,'<strong>With '+esc(player(other(edge))+(state.players[other(edge)].character ? ' ('+state.players[other(edge)].name+')':''))+'</strong>')).join('')+'</ul></section>';
}
function setup() {
  const rel = state.phase === 'relationships';
  const mix = {3:'One Need, one Object and one Location.',4:'Two nonadjacent Needs, one Object and one Location.',5:'Two nonadjacent Needs, one Object, one Location and one more Object or Location.'};
  const top = heading(rel ? 'Setup · Relationships':'Setup · Details',player(state.turn)+'’s turn',rel ? 'Place a relationship between any open pair of neighbors.' : 'Attach one detail to each relationship. '+mix[state.players.length]);
  if (tv) return top;
  // Cards that lose their last open spot stay in view, greyed, so nobody's card vanishes while they read it.
  const step = state.hand.filter(c => rel === (c.kind === 'Relationship'));
  const cards = step.filter(c => c.pairs.length), blocked = step.filter(c => !c.pairs.length);
  const greyed = blocked.map(c=>'<div class="card blocked"><small>'+esc(c.kind)+' · no open spot</small>'+esc(c.text)+'</div>').join('');
  if (!active()) return top+'<p class="muted">Your cards for this step</p>'+cards.map(c=>'<p>'+esc(c.text)+'</p>').join('')+greyed;
  const choice = cards.find(c=>c.id === selected);
  const buttons = cards.map(c=>'<button class="card" data-card="'+esc(c.id)+'"><small>'+esc(c.kind)+'</small>'+esc(c.text)+'</button>').join('')+greyed;
  const pick = choice ? '<h2>Place between</h2>'+actions(...choice.pairs.map(edge => btn('place',pair(edge),{edge,card:choice.id}))) : '';
  return top+(choice ? '<div class="card"><small>'+esc(choice.kind)+'</small>'+esc(choice.text)+'</div>'+pick+btn('unselect','Choose a different card',{},'secondary') :
    '<section class="panel"><h2>Your hand</h2>'+buttons+(cards.length ? '' : '<p>You have no card that fits an open spot. Pass to the next player.</p>')+'</section>')+actions(btn('pass','Pass turn',{},'secondary'));
}
function characters() {
  const all = state.players.every(p=>p.character);
  let editor = '';
  if (!tv) {
    // Group the names by the kind of card they came from. Many playsets put titles on Objects, first names on Needs and surnames on Relationships.
    const groups = ['Object','Need','Location','Relationship'].map(kind=>[kind,[...new Set(state.hand.filter(c=>c.kind === kind).map(c=>c.backName).filter(Boolean))]]).filter(([,names])=>names.length);
    const plural = {Object:'Objects',Need:'Needs',Location:'Locations',Relationship:'Relationships'};
    const suggestions = groups.length ? '<div><p>Tap names from your leftover cards to combine them in order.</p>'+
      groups.map(([kind,names])=>'<p class="muted names-from">From '+plural[kind]+'</p>'+actions(...names.map(name=>'<button type="button" class="secondary" data-back-name="'+esc(name)+'">'+esc(name)+'</button>'))).join('')+'</div>' : '';
    editor = form('name',nameField('Character name',state.players[state.seat].character)+suggestions+
      '<button type="button" class="secondary" data-back-name="">Clear name</button>','Save name');
  }
  const waiting = '<p class="status">'+esc(all ? waitingOn(state.players.flatMap((p,i)=>p.ready ? [] : [i])) || 'Starting…' : waitingOn(state.players.flatMap((p,i)=>p.character ? [] : [i])).replace('.',' to choose a name.'))+'</p>';
  // As in the lobby, the step forward stays pinned at the top: who you'll play, the table's tone lines, and the ready button.
  // The name shown follows what you type, and the button saves a typed name before saying you're ready.
  const dock = tv ? '' : '<section class="dock ready-dock" aria-label="Ready to start"><div class="dock-head"><div><p class="stage">Ready to play as</p><h2 id="ready-name">'+esc(me().character || 'No name yet')+'</h2></div>'+
    (me().ready ? '<p class="in-now">✓ Ready</p>'+btn('ready','Take it back',{on:false},'secondary small') : btn('ready','I’m ready to start',{on:true,withName:true}))+'</div>'+
    '<div class="dock-about" tabindex="0" aria-label="Tone and limits"><p class="muted">Tone and limits</p>'+(state.tone.length ? '<ul class="twists">'+state.tone.map(t=>'<li>'+esc(t.text)+'</li>').join('')+'</ul>' :
      '<p>None yet. Anyone can add a line under <strong>Tone and limits</strong> below.</p>')+'</div></section>';
  return heading('Setup · Characters','Meet the cast.','Talk through both of your relationships, then give your character a name.')+
    dock+waiting+editor+
    '<ul class="roster">'+state.players.map(p=>'<li><span>'+esc(p.name)+' · '+esc(p.character || 'Choosing a name')+(p.ready ? ' <span class="in">Ready</span>':'')+'</span></li>').join('')+'</ul>';
}
const piles = () => '<p class="piles">Outcomes left <span class="chip positive">'+state.piles.positive+' positive</span><span class="chip negative">'+state.piles.negative+' negative</span></p>';
function scene() {
  const s = state;
  const context = act()+' · Round '+actRound()+' · Scene '+(s.turn+1)+' of '+s.players.length;
  const who = player(s.turn);
  let help = 'Choose Establish to set the scene, or Resolve to choose how it ends.';
  if (s.mode === 'Establish') help = who+' sets the scene. Everyone else decides whether it ends well or badly for them.';
  if (s.mode === 'Resolve') help = 'Everyone else sets the scene. '+who+' chooses the outcome.';
  if (s.drawn) help = 'Play out the '+s.drawn+' ending. '+who+' calls the cut when the scene is over.';
  let html = heading(context,who+'’s scene',help,actor(s.turn));
  if (!s.mode && active()) html += actions(...['Establish','Resolve'].map(mode=>btn('mode',mode,{mode})));
  if (s.drawn) return html+(active() ? actions(btn('cut','Cut! End the scene')):'')+piles();
  // The reference card’s questions, for whoever is setting the scene. Kickers take their place in the opening scene.
  if (!s.kickers.length) html += '<p class="prompt">Where is the scene, and who is there? What do they want, and how will they try to get it?</p>';
  const said = v => esc(list(s.split[v].map(i=>s.players[i].name)))+' '+(s.split[v].length > 1 ? 'say':'says')+' '+v;
  if (s.split) html += '<p class="status">Split: '+signs.filter(v=>s.split[v].length).map(said).join('; ')+'. Talk it over until everyone agrees.'+(tv ? '':' Anyone can give way by changing their choice.')+'</p>';
  else if (s.mode === 'Establish') html += '<p class="status">Waiting on '+esc(list(s.waiting.map(i=>s.players[i].name)))+' to choose. The outcome is drawn when everyone agrees.</p>';
  if (!tv && (s.mode === 'Establish' && !active() || s.mode === 'Resolve' && active())) {
    html += actions(...s.available.map(v=>btn('outcome',s.myVote === v ? 'You chose '+v : sign(v),{sign:v},v)));
  }
  html += piles();
  if (s.kickers.length) html += '<section class="panel"><h2>Not sure how to begin? Borrow a Kicker.</h2><ul class="twists">'+s.kickers.map(k=>'<li>'+esc(k)+'</li>').join('')+'</ul></section>';
  return html;
}
function intermission() {
  const r = state.round;
  const help = r === 1 ? 'Play the second round of Act One, go straight to the Tilt, or wrap up with the Aftermath.' :
    r === 2 ? 'Act One is complete. Continue to choose the Tilt, or go straight to the Aftermath.' :
    r === 3 ? 'Play the second round of Act Two, or go to the Aftermath.' :
    r === 4 ? 'Both acts are complete. Take your Aftermath or play an extra round.' : 'Go around the circle again or move to the Aftermath.';
  const top = heading('Between rounds',act()+', round '+actRound()+' complete.',help+' Everyone chooses, and it happens when you all agree.');
  // The choices, and who has chosen each so far. Anyone can change their mind.
  const labels = {continue:r === 2 ? 'Choose the Tilt' : r === 1 ? 'Play Act One, round 2' : r === 3 ? 'Play Act Two, round 2' : 'Play an extra round',
    skipToTilt:'Skip to the Tilt', finish:r === 1 ? 'Skip to Aftermath' : 'Go to Aftermath'};
  const choices = Object.keys(labels).filter(c=>c !== 'skipToTilt' || r === 1);
  const who = c => state.players.filter((_,i)=>state.plan[i] === c).map(p=>p.name);
  const tally = choices.filter(c=>who(c).length).map(c=>labels[c]+': '+list(who(c))).join('. ');
  const status = '<p class="status">'+esc([tally, waitingOn(state.players.flatMap((_,i)=>state.plan[i] ? [] : [i]))].filter(Boolean).join('. '))+'</p>';
  if (tv) return top+status;
  return top+actions(...choices.map((c,i)=>btn('next',(state.plan[state.seat] === c ? '✓ ':'')+labels[c],{choice:c,round:r},i ? 'secondary' : '')))+status;
}
// Under Bad Plan rules a twist or the Act Two Need is picked in two taps: the card, then the pair it lands on.
// A pair can take only one twist. The Act Two Need can go anywhere.
const pairButtons = (type,props) => {
  const taken = edge => type === 'tilt' && state.tilt.some(c=>c.edge === edge);
  return '<h3>Which pair does it hit?</h3>'+actions(...state.edges.map((_,edge)=>taken(edge) ?
    '<button class="secondary" disabled>'+esc(pair(edge))+' · already has a twist</button>' : btn(type,pair(edge),{...props,edge})))+btn('unaim','Choose a different card',{},'secondary');
};
function tilt() {
  const s = state, bad = s.rules === 'badplan';
  let html = heading('Between acts','The Tilt','Pick one twist from the positive (blue) cards and one from the negative (red) cards for Act Two. Tied players choose together.'+
    (bad ? ' Under Bad Plan rules, each twist hits one pair, and the character closest to zero adds a Need for Act Two.' : ''));
  html += s.choices.map(o=>{
    const mine = !tv && o.seats.includes(s.seat);
    const held = mine && aim?.type === 'tilt' && aim.sign === o.sign && o.cards.find(c=>c.id === aim.card);
    const body = held ? '<div class="card"><small>'+sign(o.sign)+'</small>'+esc(held.text)+'</div>'+pairButtons('tilt',{sign:o.sign,card:held.id}) :
      mine ? o.cards.map(c=>bad ? btn('aim',c.value+' · '+c.text,{kind:'tilt',sign:o.sign,card:c.id},'card') : btn('tilt',c.value+' · '+c.text,{sign:o.sign,card:c.id},'card')).join('') :
      '<ul class="twists">'+o.cards.map(c=>'<li>'+esc(c.value+' · '+c.text)+'</li>').join('')+'</ul>';
    return '<section class="panel"><h2>'+sign(o.sign)+' · '+esc(list(o.seats.map(player)))+' '+(o.seats.length > 1 ? 'choose':'chooses')+'</h2>'+body+'</section>';
  }).join('');
  const n = s.needChoice;
  if (n) {
    const mine = !tv && n.seats.includes(s.seat);
    const held = mine && aim?.type === 'need' && n.cards.find(c=>c.id === aim.card);
    const body = held ? '<div class="card"><small>Need</small>'+esc(held.text)+'</div>'+pairButtons('need',{card:held.id}) :
      mine ? n.cards.map(c=>btn('aim',c.text,{kind:'need',card:c.id},'card')).join('') : '<ul class="twists">'+n.cards.map(c=>'<li>'+esc(c.text)+'</li>').join('')+'</ul>';
    html += '<section class="panel"><h2>Act Two Need · '+esc(list(n.seats.map(player)))+' '+(n.seats.length > 1 ? 'choose':'chooses')+'</h2><p class="muted">Closest to zero, so most in trouble. Pick a leftover Need and the pair who now share it.</p>'+body+'</section>';
  }
  return html;
}
function judgment() {
  let html = heading('Aftermath · Judgment',player(state.turn)+'’s turn','You may give one facedown outcome to another character. Tell them why, or keep your cards. A stack that is mostly positive or mostly negative usually ends well. An even mix usually ends badly.',actor(state.turn));
  if (active()) {
    const cards = state.owned.filter(c=>!c.shown);
    if (cards.length) html += form('judge','<label>Outcome<select name="card">'+cards.map((c,i)=>'<option value="'+esc(c.id)+'">'+sign(c.sign)+' · card '+(i+1)+'</option>').join('')+'</select></label><label>Give to<select name="to">'+state.players.map((p,i)=>i === state.seat ? '' : '<option value="'+i+'">'+esc(player(i))+'</option>').join('')+'</select></label>','Give card');
    html += actions(btn('judge','Keep my cards',{},'secondary'));
  }
  return html;
}
// The story so far, for a group chat. It works from the finished game or from the copy kept in the lobby afterwards.
function recapText(s = state) {
  const who = i => s.players[i].character || s.players[i].name, duo = i => who(i)+' & '+who((i+1)%s.players.length);
  const lines = ['**'+s.playset+'**','','**Cast**'];
  for (const e of s.endings) lines.push('• '+who(e.seat)+' ('+s.players[e.seat].name+'), '+score(e)+': '+e.text);
  lines.push('','**Relationships**');
  s.edges.forEach((e,i)=>lines.push('• '+duo(i)+': '+e.relationship.text+' ('+e.detail.kind+': '+e.detail.text+')'));
  if (s.tilt.length) lines.push('','**The Tilt**',...s.tilt.map(c=>'• '+c.text+(c.edge !== undefined ? ' ('+duo(c.edge)+')' : '')));
  if (s.extraNeed) lines.push('','**Act Two Need**','• '+s.extraNeed.text+' ('+duo(s.extraNeed.edge)+')');
  return lines.join('\n');
}
const recapPanel = (s,title) => '<details id="recap"><summary>'+title+'</summary><p>Copy the cast, relationships, Tilt and endings into your group chat.</p><textarea id="recap-text" readonly rows="10" aria-label="Story recap">'+esc(recapText(s))+'</textarea>'+
  actions(btn('copyRecap','Copy recap'))+'</details>';
function epilogue() {
  const s = state, told = s.endings.slice(0,s.shown), last = told.at(-1), next = s.endings[s.shown];
  let html = last ? heading('Aftermath · Ending '+s.shown+' of '+s.endings.length,player(last.seat)+' · '+score(last),last.text,actor(last.seat)) :
    heading('Aftermath','The endings','One at a time, reveal your ending and tell everyone how your character’s story ends. '+player(next.seat)+' goes first. '+totals);
  if (!s.done) {
    const mine = !tv && next.seat === s.seat;
    html += mine ? actions(btn('reveal','Reveal my ending')) : '<p class="status">'+(last ? 'Next, ':'')+esc(player(next.seat))+' reveals their ending.</p>'+
      (tv ? '' : actions(btn('reveal','Reveal it for '+player(next.seat),{},'secondary')));
  }
  // Phones keep every ending to reread. The shared screen has room for the one being told.
  if (!tv && told.length > 1) html += told.slice(0,-1).reverse().map(e=>'<section class="panel"><h2>'+esc(player(e.seat))+' · '+score(e)+'</h2><p>'+esc(e.text)+'</p></section>').join('');
  if (!s.done) return html;
  return html+'<section class="panel">'+(tv ? lookPoster('credits-poster') : '')+'<h2>Roll credits</h2><p class="muted">'+totals+'</p><ul class="roster">'+s.endings.map(e=>'<li><span>'+esc(player(e.seat))+' · '+esc(s.players[e.seat].name)+'</span><span>'+score(e)+'</span></li>').join('')+'</ul></section>'+
    (tv ? '<p class="status">Play again? Tap <strong>Pick the next playset</strong> on any phone.</p><p><a href="#">Or open a new table for a different group</a></p>' :
      '<section class="panel"><h2>Play again?</h2><p>Take this group back to pick the next playset. Everyone keeps their seat, and the recap stays available.</p>'+actions(btn('again','Pick the next playset'))+'</section>')+
    recapPanel(s,'Story recap to share');
}
function seatLinks() {
  let html = '<details id="seats"><summary>Help a player rejoin</summary><p>Make a one-use link for someone whose phone lost its seat. Their old device is signed out.</p>'+
    actions(...state.players.map((p,i)=>btn('seatLink',p.name,{seat:i},'secondary','Rejoin link for '+p.name)));
  if (rejoin) html += '<figure class="ticket rejoin"><img alt="Scan to rejoin as '+esc(rejoin.name)+'" src="'+esc(rejoin.qr)+'"><figcaption><strong>Rejoin as '+esc(rejoin.name)+'</strong><br>'+
    'This code works once and expires in 15 minutes. Anyone who sees it can take the seat, so send remote players the copied link privately.</figcaption></figure>'+
    actions(btn('copyRejoin','Copy link'),btn('seatDone','Done',{},'secondary'));
  return html+'</details>';
}
const sections = ['tone','main','tilt','about','ticker','yours','table','foot','import','seats'];
const painted = {};
const keyOf = el => !el || !app.contains(el) ? '' : el.id ? '#'+el.id : el.dataset.command ? 'c'+el.dataset.command : el.dataset.card ? 'k'+el.dataset.card :
  'backName' in el.dataset ? 'b'+el.dataset.backName : el.name ? 'n'+el.name : el.tagName === 'SUMMARY' ? 's'+el.parentElement.id : el.type === 'submit' ? 'f'+el.form?.dataset.type : '';
// The ready panel shows the name as it's typed, before it's saved.
function syncReadyName() {
  const shown = document.querySelector('#ready-name'), field = document.querySelector('form[data-type="name"] [name="name"]');
  if (shown && field) shown.textContent = field.value.trim() || me()?.character || 'No name yet';
}
// Replace only the sections that changed, and carry focus, typed values and open panels across the update.
function paint(html) {
  if (!app.querySelector('[data-section]')) app.innerHTML = sections.map(key=>'<div data-section="'+key+'"></div>').join('');
  const held = document.activeElement, focus = keyOf(held), inApp = app.contains(held);
  const caret = inApp && held.tagName === 'INPUT' ? [held.selectionStart,held.selectionEnd] : null;
  for (const key of sections) {
    const next = html[key] || '';
    if (painted[key] === next) continue;
    const box = app.querySelector('[data-section="'+key+'"]');
    const open = new Map([...box.querySelectorAll('details[id]')].map(d=>[d.id,d.open]));
    const typed = new Map([...box.querySelectorAll('form [name]')].map(f=>[f.form.dataset.type+'/'+f.name,f.value]));
    box.innerHTML = next;
    painted[key] = next;
    for (const d of box.querySelectorAll('details[id]')) if (open.has(d.id)) d.open = open.get(d.id);
    for (const f of box.querySelectorAll('form [name]')) {
      const value = typed.get(f.form.dataset.type+'/'+f.name);
      if (value !== undefined && (f.tagName !== 'SELECT' || [...f.options].some(o=>o.value === value))) f.value = value;
    }
  }
  if (inApp && !app.contains(document.activeElement)) {
    const same = focus && [...app.querySelectorAll('button,input,select,textarea,summary,a')].find(el=>keyOf(el) === focus);
    // Keep the reader's place: an update from another phone must not scroll the page under someone's thumb.
    (same || app.querySelector('h1'))?.focus({preventScroll:true});
    if (same && caret) try { same.setSelectionRange(...caret); } catch {}
  }
}
// The live region exists from page load, so screen readers announce each change to it.
function tell(text) {
  live.textContent = '';
  setTimeout(()=>{ live.textContent = text; },60);
}
function note(text) {
  notice.textContent = text;
  clearTimeout(noticeTimer);
  if (text) noticeTimer = setTimeout(()=>{ notice.textContent = ''; },6000);
}
function announce() {
  const events = state.events || [], mine = cue();
  const lines = lastEvent === null ? [] : events.filter(e=>e.n > lastEvent).map(e=>e.text);
  if (mine && mine !== lastCue) {
    lines.push(mine);
    if (lastEvent !== null) navigator.vibrate?.(200);
  }
  lastEvent = events.at(-1)?.n ?? 0; lastCue = mine;
  if (lines.length) tell(lines.join(' '));
  document.title = (mine ? '● Your move · ':'')+'Bad Plan'+(tv ? ' • Shared screen':'');
}
// A title card marks each act on the shared screen. It is decoration: the announcement carries the same news.
function marquee() {
  const era = state.phase === 'scene' ? act() : state.phase === 'tilt' ? 'The Tilt' : state.phase === 'judgment' ? 'The Aftermath':'';
  if (!era) { if (lastEra === undefined) lastEra = ''; return; }
  if (tv && lastEra !== undefined && era !== lastEra) {
    titlecard.textContent = era;
    titlecard.hidden = false;
    clearTimeout(cardTimer);
    cardTimer = setTimeout(()=>{ titlecard.hidden = true; },2800);
  }
  lastEra = era;
}
// Anyone can add a line about the tone at any time. The shared screen shows them without names.
function toneEditor() {
  const lines = state.tone;
  return '<details id="tone"><summary>Tone and limits'+(lines.length ? ' · '+lines.length:'')+'</summary><p class="muted">Add anything the story should keep out, or how it should feel. The shared screen shows every line without names. Only you can remove yours.</p>'+
    (lines.length ? '<ul class="twists">'+lines.map(t=>'<li>'+esc(t.text)+(t.mine ? ' '+btn('untone','Remove',{n:t.n},'secondary small','Remove your line '+t.text):'')+'</li>').join('')+'</ul>' : '')+
    form('tone','<label>A line about the tone<input name="text" required maxlength="100" autocomplete="off" placeholder="For example: no spiders"></label>','Add line')+'</details>';
}
function render() {
  const s = state, phase = s.phase, html = {};
  app.className = !tv ? 'phone' : s.edges.length ? 'staged':'';
  document.documentElement.classList.toggle('playing',tv && phase !== 'lobby');
  if (!tv && s.seat < 0 && phase !== 'lobby') html.main = heading('Table in play','Seats are closed.','Return with the browser you used to join, or ask the host for a rejoin link.');
  else {
    const pages = {lobby,relationships:setup,details:setup,characters,scene,break:intermission,tilt,judgment,epilogue};
    html.main = s.paused ? heading('Let’s Not','Play is paused.','Take a moment together. Change the last detail, add a line about the tone, or rewind a step. Resume when everyone is ready.')+
      (s.undo ? '<p class="muted">Last step: '+esc(s.undo)+'</p>':'')+(tv ? '' : actions(btn('resume','Resume play'),s.undo ? btn('undo','Rewind this step',{},'secondary') : '')) : pages[phase]();
    const latest = s.events?.at(-1);
    // The endings already fill the page, so the Aftermath leaves the line to the live region.
    if (latest && !['lobby','epilogue'].includes(phase)) html.ticker = '<p class="ticker"><span class="sr">Latest: </span>'+esc(latest.text)+'</p>';
    if (!tv && s.seat >= 0 && s.edges.length) html.yours = yours();
    const setupPoster = ['relationships','details','characters'].includes(phase) ? lookPoster() : '';
    if (tv && (s.about?.length || s.engineAbout?.length)) html.about = '<section class="panel about'+(setupPoster ? ' has-poster':'')+'">'+setupPoster+'<div>'+
      (s.about?.length ? '<h2>About '+esc(s.playset)+'</h2>'+s.about.map(p=>'<p>'+esc(p)+'</p>').join(''):'')+
      (s.engineAbout?.length ? '<h2>About '+esc(s.engineName)+'</h2>'+s.engineAbout.map(p=>'<p>'+esc(p)+'</p>').join(''):'')+'</div></section>';
    if (s.tilt.length) html.tilt = '<section class="panel"><h2>In play · Tilt</h2>'+s.tilt.map(c=>'<p>'+esc(c.text)+(c.edge !== undefined ? ' <span class="muted">('+esc(pair(c.edge))+')</span>':'')+'</p>').join('')+
      (s.extraNeed ? '<p>Act Two Need · '+esc(s.extraNeed.text)+' <span class="muted">('+esc(pair(s.extraNeed.edge))+')</span></p>':'')+'</section>';
    if (s.edges.length) html.table = board();
    if (!tv && s.seat >= 0) html.foot = toneEditor()+'<div class="foot">'+(s.paused ? '' : btn('pause','Let’s Not',{},'secondary'))+'</div>';
  }
  // Tone lines sit in a strip at the top of the shared screen, so they're in view whatever else is on it.
  if (tv && s.tone?.length) html.tone = '<p class="tonebar"><strong>Tone</strong> '+s.tone.map(t=>'<span>'+esc(t.text)+'</span>').join('')+'</p>';
  if (tv && phase === 'lobby') html.import = '<details id="import"><summary>Import decks</summary><p>Choose purchased print-and-play PDFs or Markdown decks from this computer. They stay in this browser: phones only see the cards dealt to them.</p><input id="deck-files" aria-label="Deck files" type="file" accept=".md,.pdf" multiple><p><a href="#help/decks" target="_blank">How to write your own deck</a></p></details>'+(importStatus ? '<p>'+esc(importStatus)+'</p>':'');
  if (tv && phase !== 'lobby' && !s.done) html.seats = seatLinks();
  paint(html);
  syncReadyName();
  dress(phase === 'lobby' ? null : s.look);
  announce();
  marquee();
  app.setAttribute('aria-busy','false');
}
// The host screen reads its own table. A phone asks the host screen through the relay.
function request(route,action) {
  if (tv) throw Error('The shared screen cannot play a seat. Join from a phone or another browser.');
  return conn.request(route,action);
}
// A view that started before this player’s own command can arrive late. Never step backwards.
function show(fresh) {
  if (busy || state && fresh.rev < state.rev) return;
  state = fresh; render();
}
async function refresh() {
  if (!role || reading || busy) return;
  if (tv) return show(conn.view());
  reading = true;
  try { show(await request('state')); connection(''); }
  catch(e) { connection(e.message); }
  finally {reading=false;}
}
function connection(message) {
  if (message) { error.textContent = message; error.dataset.connection = '1'; }
  else if (error.dataset.connection) { error.textContent = ''; delete error.dataset.connection; }
}
// Phones on plain HTTP have no clipboard API, so fall back to copying from a visible field.
async function copyText(text,field) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    field?.focus(); field?.select();
    if (!field || !document.execCommand('copy')) throw Error('Copying is unavailable here. Select the text and copy it by hand.');
  }
}
async function command(a) {
  if (busy) return;
  if (a.type === 'unselect') {selected=null; render(); return;}
  if (a.type === 'preview') {preview=a.name; render(); return;}
  if (a.confirm && !confirm(a.confirm)) return;
  delete a.confirm;
  if (a.type === 'aim') {aim={type:a.kind,sign:a.sign,card:a.card}; render(); return;}
  if (a.type === 'unaim') {aim=null; render(); return;}
  if (a.type === 'seatDone') {rejoin=null; render(); return;}
  busy=true; error.textContent='';
  try {
    if (a.type === 'newTable') {
      if (!crypto.subtle) throw Error('Open the shared screen at its https:// address, or at http://localhost on the computer running the app.');
      location.assign('#screen/'+await tables.create({encrypt:!config.lan}));
    } else if (a.type === 'copyInvite') {
      await copyText(invite);
      note('Invite copied. Anyone with it can join this table, so share it privately.');
    } else if (a.type === 'copyRejoin') {
      await copyText(rejoin.link);
      note('Rejoin link for '+rejoin.name+' copied.');
    } else if (a.type === 'copyRecap') {
      const field=document.querySelector('#recap-text');
      await copyText(field.value,field);
      note('Recap copied.');
    } else if (a.type === 'seatLink') {
      const {name,code} = conn.seatCode(a.seat);
      const link = joinLink(conn.key,code);
      rejoin = {name,link,qr:await qr(link)};
      note('Rejoin link ready for '+name+'.');
    } else if (a.type === 'join') {
      const joined = await request('join',a);
      localStorage.setItem(storageKey,joined.token);
    } else {
      if (a.withName) {
        // Save a typed name first, so nobody starts the game with a name they never saved.
        const typed = document.querySelector('form[data-type="name"] [name="name"]')?.value.trim();
        if (typed && typed !== me().character) await request('act',{type:'name',name:typed,rev:state.rev});
        delete a.withName;
      }
      await request('act',{...a,rev:state.rev,round:state.round,turn:state.turn});
      // A line that was added shouldn't stay in the box, inviting a second copy.
      if (a.type === 'tone') { const box = document.querySelector('form[data-type="tone"] [name="text"]'); if (box) box.value = ''; }
    }
    selected=null; aim=null;
  } catch(e) { note(''); error.textContent=e.message; }
  finally {
    busy=false;
    if (state && a.type === 'seatLink') render();
    await refresh();
  }
}
app.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if (b?.hasAttribute('data-back-name')) {
    const field = b.form.elements.name;
    const name = b.dataset.backName;
    const value = name ? [field.value.trim(),name].filter(Boolean).join(' ') : '';
    if (value.length > field.maxLength) {
      field.setCustomValidity('Shorten the name before adding another card.');
      field.reportValidity();
      field.setCustomValidity('');
    } else {
      field.value = value;
    }
    syncReadyName();
    return;
  }
  if (b?.dataset.card) {selected=b.dataset.card;render();}
  if (b?.dataset.command) command(JSON.parse(b.dataset.command));
});
app.addEventListener('input',e=>{ if (e.target.form?.dataset.type === 'name') syncReadyName(); });
app.addEventListener('change',async e=>{
  if (['opt-engine','opt-rules'].includes(e.target.id)) return command({type:'options',[e.target.id === 'opt-engine' ? 'engine' : 'rules']:e.target.value});
  if(e.target.id !== 'deck-files') return;
  const selectedFiles = [...e.target.files];
  busy = true;
  e.target.disabled = true;
  const messages = [];
  for(const file of selectedFiles) {
    try {
      if (file.size > 16*1024*1024) throw Error('The deck must be under 16 MB.');
      const result = await importDeck(file);
      messages.push((result.updated ? 'Updated ' : result.added ? 'Imported ' : 'Already installed: ')+result.deck.name+'.');
    } catch(err) { messages.push(file.name+': '+err.message); }
  }
  importStatus = messages.join(' ');
  busy = false;
  conn.changed();
  tell(importStatus);
});
app.addEventListener('submit',e=>{
  e.preventDefault();
  const a={type:e.target.dataset.type,...Object.fromEntries(new FormData(e.target))};
  if ('to' in a) a.to=Number(a.to);
  command(a);
});
const full=document.querySelector('#full'); full.hidden=!tv;
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){error.textContent=e.message;}};
document.addEventListener('fullscreenchange',()=>full.textContent=document.fullscreenElement?'Exit full screen':'Full screen');
// Nobody touches the host computer during a long scene, so ask the display to stay on.
async function stayAwake() {
  try { if (tv && document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch {}
}
document.addEventListener('visibilitychange',()=>{
  if (document.visibilityState !== 'visible') return;
  stayAwake();
  conn?.wake();
  refresh();
});
window.addEventListener('online',() => conn?.wake());
function where(t) {
  if (t.phase === 'lobby') return 'In the lobby';
  if (['relationships','details','characters'].includes(t.phase)) return 'Setting up';
  if (['judgment','epilogue'].includes(t.phase)) return 'In the Aftermath';
  return (t.round > 2 ? 'Act Two':'Act One')+(t.playset ? ' of '+t.playset:'');
}
function home() {
  tables.refresh();
  const saved = tables.list();
  app.innerHTML = heading('Screening room',saved.length ? 'Welcome back.' : 'Bring a bad plan.',saved.length ? 'Pick up a saved table or start a new one.' :
    'Open this page on the computer everyone can see, such as a laptop on the table or a computer connected to the TV, and start a table. Everyone else joins on their phone by scanning its code.')+
    (saved.length ? '<ul class="roster">'+saved.map(t=>'<li><a href="#screen/'+esc(t.id)+'">'+esc(list(t.players))+'</a><span class="muted">'+esc(where(t))+'</span></li>').join('')+'</ul>' : '')+
    actions(btn('newTable','Start a new table'))+
    (saved.length ? '' : '<p class="muted">The shared screen runs the game and saves it in this browser. Players connect to it directly, sealed with a key that never reaches a server.</p>')+
    '<p><a href="#help">How to play, and how to write your own decks</a></p>';
  app.setAttribute('aria-busy','false');
}
function help() {
  document.title = 'Help · Bad Plan';
  app.className = 'help';
  app.innerHTML = helpPage();
  wireHelp(app);
  app.setAttribute('aria-busy','false');
  const section = helpSection(location.hash)?.[1];
  if (section) document.getElementById(section)?.scrollIntoView();
}
async function boot(){
  if (parts[0] === 'help') return help();
  if (!role) return home();
  if (!id) { app.innerHTML = heading('Screening room','This link is incomplete.','Scan the code on the shared screen again, or ask the host to copy the invite.'); return; }
  if (tv) {
    if (!crypto.subtle) { app.innerHTML = heading('Screening room','Open the shared screen securely.','Use the https:// address, or http://localhost on the computer running the app.'); return; }
    try {
      conn = await hostTable(id,{base,onChange:refresh,onStatus:s => connection(s.final || (s.online ? '' : 'Phones can’t reach this table right now. Reconnecting…'))});
    } catch(e) { app.innerHTML = heading('Screening room','This table isn’t saved in this browser.','Open the table on the computer that started it, or start a new one.')+actions(btn('newTable','Start a new table')); app.setAttribute('aria-busy','false'); return; }
    invite = joinLink(conn.key);
    inviteQR = await qr(invite);
  } else {
    if (!config.lan && !localStorage.getItem(keyStore)) { app.innerHTML = heading('Screening room','This invite is missing its key.','Scan the code on the shared screen again, or ask the host to copy the invite link.'); return; }
    conn = await joinTable({base,id,key:localStorage.getItem(keyStore) || '',token:() => localStorage.getItem(storageKey) || '',
      onState:fresh => { connection(''); show(fresh); },
      // A phone opened before the shared screen was updated keeps the old version until it reloads.
      onBuild:build => { if (build !== __BUILD__) { const b = document.querySelector('#update'); b.textContent = 'New version: reload this phone and the shared screen'; b.hidden = false; } },
      onStatus:s => connection(s.final || (!s.online ? 'Reconnecting to the table…' : s.host ? '' : 'Waiting for the shared screen…'))});
    if (claimCode) {
      // The claim waits until the shared screen answers.
      const claim = async () => {
        try { localStorage.setItem(storageKey,(await request('claim',{code:claimCode})).token); await refresh(); }
        catch(e) { if (/offline|Reconnecting/.test(e.message)) return setTimeout(claim,1000); error.textContent = e.message; }
      };
      claim();
    }
  }
  stayAwake();
  // A phone asks for the table as soon as the relay says the shared screen is there.
  if (tv) refresh();
}
boot();
