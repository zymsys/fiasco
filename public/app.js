'use strict';
const [, role, id] = location.pathname.split('/');
const tv = role === 'tv';
const app = document.querySelector('#app');
const error = document.querySelector('#error');
let state, selected, busy = false, reading = false;
let importStatus = '';
const selectDeck = (label,field,names,preferred) => '<label for="deck-'+field+'">'+label+'</label><select id="deck-'+field+'" name="'+field+'">'+names.map(n=>'<option'+(n===preferred?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select>';
const storageKey = 'fiasco-seat-'+id;
const inviteKey = 'fiasco-invite-'+id;
if (role==='join' && /^#[a-f0-9]{48}$/.test(location.hash)) {
  sessionStorage.setItem(inviteKey,location.hash.slice(1));
  history.replaceState(null,'',location.pathname);
}
const inviteToken = sessionStorage.getItem(inviteKey);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn = (type,label,props={},cls='') => '<button class="'+cls+'" data-command="'+esc(JSON.stringify({type,...props}))+'">'+esc(label)+'</button>';
const actions = (...buttons) => '<div class="actions">'+buttons.join('')+'</div>';
const heading = (phase,title,help='') => '<p class="stage">'+esc(phase)+'</p><h1>'+esc(title)+'</h1><p class="lead">'+esc(help)+'</p>';
const form = (type,content,label) => '<form data-type="'+type+'">'+content+'<button>'+label+'</button></form>';
const nameField = (label,value='') => '<label>'+label+'<input name="name" required maxlength="40" autocomplete="off" value="'+esc(value)+'"></label>';
const player = i => state.players[i]?.character || state.players[i]?.name || '';
const pair = i => player(i)+' & '+player((i+1)%state.players.length);
const active = () => !tv && state.turn === state.seat;
const director = () => !tv && state.seat === 0;
const roster = () => '<ol class="roster">'+state.players.map((p,i)=>'<li>'+esc(p.name)+(i === 0 ? ' · Host':'')+'</li>').join('')+'</ol>';
function lobby() {
  const count = state.players.length;
  const list = '<section class="panel"><h2>Cast · '+count+' / 5</h2>'+roster()+'</section>';
  if (tv) return '<div class="lobby"><div>'+heading('Casting call','Take a seat.','Scan the code on your phone. Join in seating order to choose your neighbors.')+list+
    '<p class="muted">'+(count ? 'The first player can deal from their phone once three people join.' : 'Waiting for the first player.')+'</p></div>'+
    '<figure class="ticket"><img alt="Scan to join this table" src="/api/'+id+'/qr"><figcaption><strong>Join this table</strong><br><a href="'+esc(state.joinUrl)+'">'+esc(state.joinUrl)+'</a></figcaption></figure></div>'+
    (['localhost','127.0.0.1','[::1]'].includes(location.hostname) ? '<details><summary>Import decks</summary><p>Choose purchased print-and-play PDFs or Markdown decks from this computer.</p><input id="deck-files" aria-label="Deck files" type="file" accept=".md,.pdf" multiple></details><p role="status">'+esc(importStatus)+'</p>' : '');
  if (state.seat < 0) return heading('Casting call','Take a seat.','Join in the order you want to sit around the circle.')+form('join',nameField('Your name'),'Join table')+list;
  return heading('Casting call','You’re in, '+player(state.seat)+'.',director() ? 'You have the host controls. Deal when everyone has joined.' : 'Waiting for the host to deal.')+list+
    (director() && count >= 3 ? form('start',selectDeck('Playset','playset',state.playsets,'Poppleton Mall')+selectDeck('Engine','engine',state.engines,state.defaultEngine),'Deal cards'):'');
}
function board() {
  const rows = state.edges.map((e,i) => '<li><strong>'+esc(pair(i))+'</strong><div>'+esc(e.relationship?.text || 'Open relationship')+'</div>'+(e.detail ? '<small>'+esc(e.detail.kind)+' · '+esc(e.detail.text)+'</small>' : '')+'</li>').join('');
  return '<details id="board" '+(tv && ['relationships','details','characters'].includes(state.phase) ? 'open':'')+'><summary>Relationships around the circle</summary><ol class="pairs">'+rows+'</ol></details>';
}
function setup() {
  const rel = state.phase === 'relationships';
  const mix = {3:'One Need, one Object and one Location.',4:'Two nonadjacent Needs, one Object and one Location.',5:'Two nonadjacent Needs, one Object, one Location and one more Object or Location.'};
  const top = heading(rel ? 'Setup · Relationships':'Setup · Details',player(state.turn)+'’s turn',rel ? 'Place a relationship between any open pair of neighbors.' : 'Attach one detail to each relationship. '+mix[state.players.length]);
  if (tv) return top;
  const cards = state.hand.filter(c => c.pairs.length);
  if (!active()) return top+'<p class="muted">Your available cards</p>'+cards.map(c=>'<p>'+esc(c.text)+'</p>').join('');
  const choice = cards.find(c=>c.id === selected);
  const buttons = cards.map(c=>'<button class="card" aria-pressed="'+(c === choice)+'" data-card="'+esc(c.id)+'"><small>'+esc(c.kind)+'</small>'+esc(c.text)+'</button>').join('');
  const pick = choice ? '<h2>Place between</h2>'+actions(...choice.pairs.map(edge => btn('place',pair(edge),{edge,card:choice.id}))) : '';
  return top+(choice ? '<p class="card">'+esc(choice.text)+'</p>'+pick+btn('unselect','Choose a different card',{},'secondary') :
    '<section class="panel"><h2>Your hand</h2>'+(buttons || '<p>You have no matching cards. Pass to the next player.</p>')+'</section>')+actions(btn('pass','Pass turn',{},'secondary'));
}
function characters() {
  const all = state.players.every(p=>p.character);
  let editor = '';
  if (!tv) {
    const names = [...new Set(state.hand.map(card=>card.backName).filter(Boolean))];
    const suggestions = names.length ? '<div><p>Tap names from your leftover cards to combine them in order.</p>'+
      actions(...names.map(name=>'<button type="button" class="secondary" data-back-name="'+esc(name)+'">'+esc(name)+'</button>'))+'</div>' : '';
    editor = form('name',nameField('Character name',state.players[state.seat].character)+suggestions+
      '<button type="button" class="secondary" data-back-name="">Clear name</button>','Save name');
  }
  return heading('Setup · Characters','Meet the cast.','Talk through both of your relationships, then give your character a name.')+
    editor+
    '<ul class="roster">'+state.players.map(p=>'<li>'+esc(p.name)+' · '+esc(p.character || 'Choosing a name')+'</li>').join('')+'</ul>'+
    (director() && all ? actions(btn('scenes','Start scenes')):'');
}
function scene() {
  const s = state;
  const context = 'Round '+s.round+' · Scene '+(s.turn+1)+' of '+s.players.length;
  const who = player(s.turn);
  let help = 'Choose Establish to set the scene, or Resolve to choose how it ends.';
  if (s.mode === 'Establish') help = who+' sets the scene. Everyone else decides whether it ends well or badly for '+who+'.';
  if (s.mode === 'Resolve') help = 'Everyone else sets the scene. '+who+' chooses the outcome.';
  if (s.drawn) help = 'Play out the '+s.drawn+' ending. '+who+' calls the cut when the scene is over.';
  let html = heading(context,who+'’s scene',help);
  if (!s.mode && active()) html += actions(...['Establish','Resolve'].map(mode=>btn('mode',mode,{mode})));
  if (s.drawn) return html+(active() ? actions(btn('cut','End scene')):'');
  if (s.mode === 'Establish') html += '<p>'+s.voted+' of '+(s.players.length-1)+' votes in.'+(s.tied ? ' Tied. Discuss it, then change a vote.':'')+'</p>';
  if (!tv && (s.mode === 'Establish' && !active() || s.mode === 'Resolve' && active())) {
    html += actions(...s.available.map(sign=>btn('outcome',(s.myVote === sign ? 'Voted ' : '')+sign,{sign},sign)));
  }
  return html;
}
function intermission() {
  const r = state.round;
  const help = r === 1 ? 'Play another round of Act One, choose the Tilt to start Act Two, or wrap up with the Aftermath.' :
    r === 2 ? 'Act One is complete. Continue to choose the Tilt, or go straight to Judgment.' :
    r === 4 ? 'Both standard acts are complete. Take your Aftermath or play an extra round.' : 'Go around the circle again or move to Judgment and the Aftermath.';
  const top = heading('Between rounds','Round '+r+' complete.',help);
  if (!director()) return top+'<p>The host chooses on their phone.</p>';
  return top+actions(
    btn('continue',r === 2 ? 'Choose the Tilt' : 'Play round '+(r+1)),
    r === 1 ? btn('skipToTilt','Skip to the Tilt',{},'secondary') : '',
    btn('finish',r === 1 ? 'Skip to Aftermath' : 'Go to Aftermath',{},'secondary')
  );
}
function tilt() {
  return heading('Between acts','The Tilt','Pick one twist from each available color for Act Two. Tied players choose together.')+
    state.choices.map(o=>'<section class="panel"><h2>'+esc(o.sign)+' · '+esc(o.seats.map(player).join(' & '))+'</h2>'+o.cards.map(c=>!tv && o.seats.includes(state.seat) ? btn('tilt',c.value+' · '+c.text,{sign:o.sign,card:c.id},'card') : '<p>'+esc(c.value+' · '+c.text)+'</p>').join('')+'</section>').join('');
}
function judgment() {
  let html = heading('Aftermath · Judgment',player(state.turn)+'’s turn','You may give one facedown outcome to another character. Tell them why, or keep your cards.');
  if (active()) {
    const cards = state.owned.filter(c=>!c.shown);
    if (cards.length) html += form('judge','<label>Outcome<select name="card">'+cards.map((c,i)=>'<option value="'+esc(c.id)+'">'+esc(c.sign)+' · card '+(i+1)+'</option>').join('')+'</select></label><label>Give to<select name="to">'+state.players.map((p,i)=>i === state.seat ? '' : '<option value="'+i+'">'+esc(player(i))+'</option>').join('')+'</select></label>','Give card');
    html += actions(btn('judge','Keep my cards',{},'secondary'));
  }
  return html;
}
function epilogue() {
  return heading('Aftermath','Roll credits.','In order, read your result and tell everyone how your character’s story ends.')+
    state.endings.map(e=>'<section class="panel"><h2>'+esc(player(e.seat))+' · '+(e.score < 0 ? 'Red ': e.score > 0 ? 'Blue ':'')+Math.abs(e.score)+'</h2><p>'+esc(e.text)+'</p></section>').join('')+(tv ? '<p><a href="/" style="color:var(--gold)">Open a new table</a></p>':'');
}
function render() {
  const open = document.querySelector('#board')?.open;
  const phase = state.phase;
  app.className = tv ? '' : 'phone';
  if (state.paused) app.innerHTML = heading('Let’s Not','Pause the scene.','Take a moment together. Rewind or change the last detail before continuing.')+(tv ? '' : actions(btn('resume','Resume play')));
  else if (!tv && state.seat < 0 && phase !== 'lobby') app.innerHTML = heading('Table in play','Seats are closed.','Return with the browser you used to join.');
  else {
    const pages = {lobby,relationships:setup,details:setup,characters,scene,break:intermission,tilt,judgment,epilogue};
    app.innerHTML = pages[phase]();
    if (state.tilt.length) app.innerHTML += '<section class="panel"><h2>In play · Tilt</h2>'+state.tilt.map(c=>'<p>'+esc(c.text)+'</p>').join('')+'</section>';
    if (state.edges.length) app.innerHTML += board();
    if (!tv && state.seat >= 0 && phase !== 'epilogue') app.innerHTML += '<div class="foot">'+btn('pause','Let’s Not',{},'secondary')+'</div>';
  }
  if (tv && state.remote) {
    const {invite,message}=state.remote;
    if (invite) app.innerHTML += '<section class="panel"><h2>Remote play</h2><label>Discord player invite<input readonly id="remote-invite" value="'+esc(invite)+'"></label>'+
      actions(btn('copyInvite','Copy invite'),btn('remoteStop','Stop remote play',{},'secondary'))+'</section>';
    else if(phase!=='epilogue') app.innerHTML += '<details><summary>Play remotely</summary><p>Open a temporary router port for this table. Anyone with the invite can connect directly to your public IP over unencrypted HTTP. Keep this host screen open during play.</p>'+btn('remoteStart','Start remote play')+'</details>';
    if(message) app.innerHTML += '<p role="status">'+esc(message)+'</p>';
  }
  if (open && document.querySelector('#board')) document.querySelector('#board').open = true;
  app.setAttribute('aria-busy','false');
}
async function request(path,data) {
  const token = localStorage.getItem(storageKey);
  const res = await fetch(path,{method:data ? 'POST':'GET',headers:{'Content-Type':'application/json',...(tv ? {'X-Fiasco-Screen':'tv'}:{}),...(inviteToken ? {'X-Table-Invite':inviteToken}:{}),...(!tv && token ? {Authorization:'Bearer '+token}:{})},body:data ? JSON.stringify(data):undefined});
  const result = await res.json();
  if (!res.ok) throw Error(result.error || 'Request failed.');
  return result;
}
const endpoint = route => '/api/'+id+'/'+route;
async function refresh() {
  if (reading || busy || (inviteToken && state?.phase==='epilogue')) return;
  reading = true;
  try {
    const fresh = await request(endpoint('state'));
    if (!busy && (!state || fresh.rev > state.rev || fresh.seat !== state.seat || fresh.remote?.invite !== state.remote?.invite || fresh.remote?.message !== state.remote?.message || fresh.playsets.length !== state.playsets.length || fresh.engines.length !== state.engines.length)) {
      const draft = app.querySelector('input[name=name]');
      const preserve = draft && state?.phase === fresh.phase && state?.seat === fresh.seat ? {value:draft.value,focus:draft===document.activeElement}:null;
      state = fresh; render();
      const field = app.querySelector('input[name=name]');
      if (preserve && field) { field.value = preserve.value; if(preserve.focus) field.focus(); }
    }
    if (error.dataset.connection) {error.textContent='';delete error.dataset.connection;}
  } catch(e) { error.textContent = e.message+' · Reconnecting…';error.dataset.connection='1'; }
  finally {reading=false;}
}
async function command(a) {
  if (busy) return;
  if (a.type === 'unselect') {selected=null; render(); return;}
  busy=true; error.textContent='';
  try {
    if (a.type === 'copyInvite') {
      const input=document.querySelector('#remote-invite');
      input.select();
      await navigator.clipboard.writeText(input.value);
      error.textContent='Invite copied.';
    } else if (a.type === 'remoteStart' || a.type === 'remoteStop') {
      error.textContent=a.type==='remoteStart' ? 'Contacting your router…':'Closing remote play…';
      await request(endpoint('remote/'+(a.type==='remoteStart'?'start':'stop')),{});
      error.textContent='';
    } else if (a.type === 'join') {
      const joined = await request(endpoint('join'),a);
      localStorage.setItem(storageKey,joined.token);
    } else await request(endpoint('act'),{...a,rev:state.rev,round:state.round,turn:state.turn});
    selected=null;
  } catch(e) { error.textContent=e.message; }
  finally { busy=false; await refresh(); }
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
    return;
  }
  if (b?.dataset.card) {selected=b.dataset.card;render();}
  if (b?.dataset.command) command(JSON.parse(b.dataset.command));
});
app.addEventListener('change',async e=>{
  if(e.target.id !== 'deck-files') return;
  const selectedFiles = [...e.target.files];
  busy = true;
  e.target.disabled = true;
  const messages = [];
  for(const file of selectedFiles) {
    try {
      const response = await fetch('/api/import?name='+encodeURIComponent(file.name),{
        method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      messages.push((result.updated ? 'Added card-back names to ' : result.added ? 'Imported ' : 'Already installed: ')+result.name+'.');
    } catch(err) { messages.push(file.name+': '+err.message); }
  }
  importStatus = messages.join(' ');
  busy = false;
  render();
  await refresh();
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
async function boot(){
  if (!role) {
    try {const {id}=await request('/api/new',{}); location.replace('/tv/'+id);}
    catch(e){app.innerHTML=heading('Screening room','Open the host screen',e.message);}
  } else {await refresh();setInterval(refresh,800);}
}
boot();
