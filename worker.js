import {DurableObject} from 'cloudflare:workers';
import {receive, closed, relayTable} from './relay.js';

// The hosted app: Cloudflare serves the files in dist/, and one Durable Object per table relays sealed messages.
// The relay can't read them, and nothing is stored: hibernation keeps only each socket's role.
export class TableRelay extends DurableObject {
  room(id) {
    return {
      id,
      sockets:() => this.ctx.getWebSockets(),
      meta:ws => ws.deserializeAttachment()?.meta,
      tag:(ws,meta) => ws.serializeAttachment({id,meta}),
    };
  }
  async fetch(request) {
    const id = relayTable(request.url,request.headers.get('Origin'));
    if (!id || request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a relay connection.',{status:400});
    const [client,server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({id,meta:{}});
    return new Response(null,{status:101,webSocket:client});
  }
  async webSocketMessage(ws,message) {
    await receive(this.room(ws.deserializeAttachment().id),ws,typeof message === 'string' ? message : null);
  }
  async webSocketClose(ws,code,reason) {
    closed(this.room(ws.deserializeAttachment().id),ws);
    try { ws.close(code === 1005 ? 1000 : code,reason); } catch {}
  }
  async webSocketError(ws) {
    closed(this.room(ws.deserializeAttachment().id),ws);
  }
}

export default {
  async fetch(request,env) {
    const id = relayTable(request.url,request.headers.get('Origin'));
    if (id) return env.RELAY.get(env.RELAY.idFromName(id)).fetch(request);
    return env.ASSETS.fetch(request);
  },
};
