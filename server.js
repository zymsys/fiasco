import http from 'node:http';
import {networkInterfaces} from 'node:os';
import {readFile} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer} from 'ws';
import {receive, closed, relayTable, limits} from './relay.js';

// Offline play: this computer serves the app and relays between the host screen and phones on the same network.
// The game itself still runs in the host screen's browser.
const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
const headers = type => ({'Content-Type':type+(type.startsWith('image/') && type !== 'image/svg+xml' ? '' : '; charset=utf-8'),'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});

export function lanAddress() {
  const interfaces = Object.entries(networkInterfaces()).sort(([a],[b]) => Number(b === 'en0')-Number(a === 'en0'));
  return interfaces.flatMap(([,entries]) => entries).find(x => x.family === 'IPv4' && !x.internal)?.address;
}

// `hosted` serves no config.json, so pages behave as on the hosted site: sealed messages and an offline cache.
export function createServer({root = 'dist',joinOrigin,hosted = false} = {}) {
  const tables = new Map();
  const server = http.createServer(async (req,res) => {
    const url = new URL(req.url,'http://localhost');
    if (req.method !== 'GET') return res.writeHead(405).end();
    // Phones on the local network have no encryption key: the relay is the host's own computer.
    if (url.pathname === '/config.json' && !hosted) {
      return res.writeHead(200,headers('application/json')).end(JSON.stringify({lan:true,encrypt:false,joinBase:joinOrigin ? new URL('/',joinOrigin).href : undefined}));
    }
    const path = normalize(url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname));
    if (path.includes('..') || !Object.hasOwn(types,extname(path))) return res.writeHead(404).end();
    try {
      const body = await readFile(join(root,path));
      res.writeHead(200,headers(types[extname(path)])).end(body);
    } catch { res.writeHead(404).end(); }
  });
  const sockets = new WebSocketServer({noServer:true,maxPayload:limits.message});
  server.on('upgrade',(req,socket,head) => {
    const id = relayTable(new URL(req.url,'http://'+req.headers.host).href,req.headers.origin);
    if (!id) return socket.destroy();
    sockets.handleUpgrade(req,socket,head,ws => {
      if (!tables.has(id)) tables.set(id,new Map());
      const members = tables.get(id);
      members.set(ws,{});
      const room = {id,sockets:() => [...members.keys()],meta:s => members.get(s),tag:(s,meta) => members.set(s,meta)};
      ws.on('message',(data,binary) => receive(room,ws,binary ? null : data.toString()).catch(() => ws.close()));
      ws.on('close',() => {
        closed(room,ws);
        members.delete(ws);
        if (!members.size) tables.delete(id);
      });
    });
  });
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4263);
  const ip = lanAddress();
  const joinOrigin = process.env.JOIN_ORIGIN || (ip ? 'http://'+ip+':'+port : undefined);
  const hosted = process.env.HOSTED === '1';
  const server = createServer({joinOrigin,hosted}).listen(port,'0.0.0.0',() => {
    if (hosted) console.log('Hosted preview: http://localhost:'+port+'   Sealed messages; phones need HTTPS or localhost.');
    else console.log('Host screen: http://localhost:'+port+'   Phones join at: '+(joinOrigin || 'the host’s LAN address'));
  });
  const shutdown = () => { server.close(); server.closeAllConnections(); };
  process.once('SIGINT',shutdown);
  process.once('SIGTERM',shutdown);
}
