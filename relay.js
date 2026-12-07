// The relay forwards sealed messages between one host screen and its phones. It stores nothing.
// `room` adapts a socket host: Node keeps sockets in memory, a Durable Object keeps them across hibernation.
//   room.id: the table address    room.sockets(): open sockets    room.meta(ws) / room.tag(ws, meta)
export const limits = {message:64*1024, guests:16};
export const closeCodes = {replaced:4001, badHost:4003, full:4008, protocol:4400};

// A table's address is a digest of the host secret, so the relay can tell the real host screen without storing anything.
export async function tableId(secret) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret));
  return [...new Uint8Array(digest).slice(0,16)].map(b => b.toString(16).padStart(2,'0')).join('');
}
const send = (ws,message) => { try { ws.send(JSON.stringify(message)); } catch {} };
const peerId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2,'0')).join('');

export async function receive(room,ws,raw) {
  if (typeof raw !== 'string' || raw.length > limits.message) return ws.close(closeCodes.protocol,'Message too large.');
  let message;
  try { message = JSON.parse(raw); } catch { return ws.close(closeCodes.protocol,'Malformed message.'); }
  const me = room.meta(ws);
  const others = () => room.sockets().filter(s => s !== ws && room.meta(s)?.role);
  const host = () => others().find(s => room.meta(s).role === 'host');
  const guests = () => others().filter(s => room.meta(s).role === 'guest');
  if (!me?.role) {
    if (message.hello === 'host') {
      if (typeof message.secret !== 'string' || await tableId(message.secret) !== room.id) return ws.close(closeCodes.badHost,'Not the host of this table.');
      // A newer host screen takes over, so a reloaded or moved TV keeps the table. Phones never see a gap.
      const replaced = others().filter(s => room.meta(s).role === 'host');
      room.tag(ws,{role:'host'});
      for (const old of replaced) { room.tag(old,{}); old.close(closeCodes.replaced,'This table opened in another window.'); }
      send(ws,{guests:guests().map(s => room.meta(s).peer)});
      for (const g of guests()) send(g,{host:true});
    } else if (message.hello === 'guest') {
      if (guests().length >= limits.guests) return ws.close(closeCodes.full,'This table is full.');
      const peer = peerId();
      room.tag(ws,{role:'guest',peer});
      send(ws,{welcome:peer,host:!!host()});
      const h = host();
      if (h) send(h,{joined:peer});
    } else ws.close(closeCodes.protocol,'Say hello first.');
    return;
  }
  if (typeof message.data !== 'string') return ws.close(closeCodes.protocol,'Send data.');
  if (me.role === 'host') {
    const target = guests().find(s => room.meta(s).peer === message.to);
    if (target) send(target,{data:message.data});
  } else {
    const h = host();
    if (h) send(h,{from:me.peer,data:message.data});
    else send(ws,{host:false});
  }
}

export function closed(room,ws) {
  const me = room.meta(ws);
  const rest = room.sockets().filter(s => s !== ws && room.meta(s)?.role);
  if (me?.role === 'host') {
    if (!rest.some(s => room.meta(s).role === 'host')) for (const g of rest) send(g,{host:false});
  } else if (me?.role === 'guest') {
    for (const h of rest.filter(s => room.meta(s).role === 'host')) send(h,{left:me.peer});
  }
}

// Relay addresses look like /relay/<table id>. Only pages from the same site may use the relay.
export function relayTable(url,origin) {
  const match = new URL(url).pathname.match(/^\/relay\/([a-f0-9]{32})$/);
  if (!match || origin && new URL(origin).host !== new URL(url).host) return '';
  return match[1];
}
