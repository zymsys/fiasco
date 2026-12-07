import {closeCodes} from '../relay.js';

// Messages are sealed with AES-GCM using the key from the invite link's #fragment, which browsers never send to a server.
// A table on the local network has no key: its relay is the host's own computer.
export async function sealer(key) {
  if (!key) return {seal:text => text, open:text => text};
  const raw = Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c => c.charCodeAt(0));
  const secret = await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
  return {
    async seal(text) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},secret,new TextEncoder().encode(text)));
      const all = new Uint8Array(iv.length+body.length);
      all.set(iv); all.set(body,iv.length);
      let binary = '';
      for (const b of all) binary += String.fromCharCode(b);
      return btoa(binary);
    },
    async open(sealed) {
      const all = Uint8Array.from(atob(sealed),c => c.charCodeAt(0));
      const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:all.slice(0,12)},secret,all.slice(12));
      return new TextDecoder().decode(plain);
    },
  };
}

export function relayUrl(base,id) {
  const url = new URL('relay/'+id,base);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.href;
}

// One WebSocket to the relay that reconnects after drops, such as a phone going to sleep.
export class RelayLink {
  constructor({url,hello,onMessage,onStatus}) {
    Object.assign(this,{url,hello,onMessage,onStatus});
    this.delay = 500; this.stopped = false;
    this.connect();
  }
  connect() {
    clearTimeout(this.timer);
    if (this.stopped || this.ws && this.ws.readyState <= WebSocket.OPEN) return;
    const ws = this.ws = new WebSocket(this.url);
    ws.onopen = () => { this.delay = 500; ws.send(JSON.stringify(this.hello)); };
    ws.onmessage = e => {
      if (ws !== this.ws) return;
      let message;
      try { message = JSON.parse(e.data); } catch { return; }
      this.onMessage(message);
    };
    ws.onclose = e => {
      if (ws !== this.ws) return;
      if ([closeCodes.replaced,closeCodes.badHost,closeCodes.full].includes(e.code)) {
        this.stopped = true;
        this.onStatus({online:false,final:e.reason || 'Disconnected.'});
        return;
      }
      this.onStatus({online:false});
      this.timer = setTimeout(() => this.connect(),this.delay);
      this.delay = Math.min(this.delay*2,8000);
    };
  }
  // Called when the page becomes visible or the network returns, so nobody waits out a backoff.
  wake() { this.delay = 500; this.connect(); }
  send(message) {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(message));
    return true;
  }
}
