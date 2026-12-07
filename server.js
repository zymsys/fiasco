import http from 'node:http';
import {networkInterfaces} from 'node:os';
import {randomBytes} from 'node:crypto';
import {readFileSync, writeFileSync, existsSync, renameSync} from 'node:fs';
import QRCode from 'qrcode';
import {RemoteTables} from './remote.js';
import {newRoom, addPlayer, act, view, check, library} from './game.js';

import {importBytes} from './scripts/import.js';

const port = Number(process.env.PORT || 4263);
const store = '.local/rooms.json';
const rooms = existsSync(store) ? JSON.parse(readFileSync(store)) : {};
const interfaces = Object.entries(networkInterfaces()).sort(([a],[b]) => Number(b === 'en0')-Number(a === 'en0'));
const ip = interfaces.flatMap(([,entries]) => entries).find(x => x.family === 'IPv4' && !x.internal)?.address;
const local = addr => ['::1','127.0.0.1','::ffff:127.0.0.1'].includes(addr);
const files = {'/app.js':'text/javascript','/style.css':'text/css'};
function persist(id, room) {
  const updated = {...rooms,[id]:room};
  writeFileSync(store+'.tmp',JSON.stringify(updated),{mode:0o600});
  renameSync(store+'.tmp',store);
  rooms[id] = room;
}
async function body(req) {
  let raw = '';
  for await (const part of req) { raw += part; check(raw.length < 4096,'Request too large.'); }
  return JSON.parse(raw || '{}');
}
const remote = new RemoteTables(handle);
function hostScreen(req) {
  return local(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host);
}
async function handle(req,res,visitor) {
  function send(status, content, type='application/json') {
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
    res.end(type === 'application/json' ? JSON.stringify(content) : content);
  }
  try {
    const url = new URL(req.url,'http://localhost');
    if (req.method === 'POST' && url.pathname === '/api/import') {
      const host = req.headers.host;
      check(local(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)
        && req.headers.origin === 'http://'+host, 'Import from the localhost TV screen.');
      check(req.headers['content-type'] === 'application/octet-stream','Choose a PDF or Markdown file.');
      let size = 0;
      const chunks = [];
      for await (const part of req) {
        size += part.length;
        check(size <= 16*1024*1024,'The deck must be under 16 MB.');
        chunks.push(part);
      }
      const result = await importBytes(Buffer.concat(chunks),url.searchParams.get('name') || '');
      const collection = result.deck.type === 'engine' ? library.engines : library.sets;
      collection.set(result.deck.name,result.deck);
      return send(200,{name:result.deck.name,added:result.added,updated:result.updated});
    }
    if (req.method === 'POST') {
      check(!req.headers.origin || new URL(req.headers.origin).host === req.headers.host,'Invalid origin.');
      check(req.headers['content-type'] === 'application/json','Use a JSON request.');
    }
    if (req.method === 'GET' && (Object.hasOwn(files,url.pathname) || /^\/(?:tv\/[a-f0-9]{12}|join\/[a-f0-9]{12})?$/.test(url.pathname))) {
      const asset = Object.hasOwn(files,url.pathname);
      return send(200,readFileSync('public'+(asset ? url.pathname : '/index.html')),asset ? files[url.pathname]:'text/html');
    }
    if (req.method === 'POST' && url.pathname === '/api/new') {
      check(local(req.socket.remoteAddress),'Open localhost on the host computer to start a table.');
      const id = randomBytes(6).toString('hex');
      persist(id,newRoom()); return send(201,{id});
    }
    const control=url.pathname.match(/^\/api\/([a-f0-9]{12})\/remote\/(start|stop)$/);
    if (req.method === 'POST' && control) {
      check(!visitor && hostScreen(req) && req.headers.origin === 'http://'+req.headers.host,'Use the localhost TV screen.');
      const [,id,operation]=control;
      check(Object.hasOwn(rooms,id),'Unknown table.');
      if(operation==='start') {
        check(rooms[id].phase!=='epilogue','This game has ended.');
        await remote.start(id);
        if (rooms[id].phase==='epilogue') await remote.stop(id);
      } else await remote.stop(id);
      return send(200,remote.status(id));
    }
    const match = url.pathname.match(/^\/api\/([a-f0-9]{12})\/(state|join|act|qr)$/);
    if (!match || !Object.hasOwn(rooms,match[1])) return send(404,{error:'Table not found. Scan the TV code again.'});
    const [,id,route] = match;
    const base = process.env.JOIN_ORIGIN || (local(req.socket.remoteAddress) && ip ? 'http://'+ip+':'+port : 'http://'+req.headers.host);
    const joinUrl = new URL('/join/'+id,base).href;
    if (req.method === 'GET' && route === 'qr') return send(200,await QRCode.toString(joinUrl,{type:'svg',margin:4}), 'image/svg+xml');
    const action = req.method === 'POST' ? await body(req) : null;
    const room = rooms[id];
    const token = req.headers.authorization?.replace(/^Bearer /,'');
    const seat = room.players.findIndex(p => p.token === token);
    if (req.method === 'GET' && route === 'state') {
      const isHost=!visitor && hostScreen(req) && req.headers['x-fiasco-screen']==='tv';
      if(isHost) remote.heartbeat(id);
      return send(200,{...view(room,seat),joinUrl:visitor ? visitor.invite : joinUrl,remote:isHost ? remote.status(id) : undefined});
    }
    const updated = structuredClone(room);
    if (action && route === 'join') {
      const key = addPlayer(updated,action.name);
      updated.rev++; persist(id,updated); return send(201,{token:key});
    }
    if (action && route === 'act') {
      // Independent phones may vote in the same scene or name their characters together.
      const sameVote = action.type === 'outcome' && room.phase === 'scene' && room.mode === 'Establish'
        && room.round === action.round && room.turn === action.turn && !room.drawn;
      const naming = action.type === 'name' && room.phase === 'characters';
      check(room.rev === action.rev || sameVote || naming || action.type === 'pause','The table has changed. Check the screen and try again.');
      act(updated,seat,action); updated.rev++; persist(id,updated);
      if (updated.phase==='epilogue') remote.finish(id);
      return send(200,{ok:true});
    }
    send(405,{error:'Method not supported.'});
  } catch (e) { send(400,{error:e.message}); }
}
const server=http.createServer((req,res)=>handle(req,res)).listen(port,'0.0.0.0',() => console.log('TV: http://localhost:'+port+'   Phones: '+(process.env.JOIN_ORIGIN || ip || 'use host LAN address')));

async function shutdown() {
  server.close();
  server.closeAllConnections();
  await remote.stop();
}
process.once('SIGINT',shutdown);
process.once('SIGTERM',shutdown);
