import http from 'node:http';
import {randomBytes, randomInt} from 'node:crypto';
import {isIPv4} from 'node:net';
import {Client} from '@runonflux/nat-upnp';

const leaseSeconds = 120;
const timeout = () => AbortSignal.timeout(8000);
function publicIPv4(ip) {
  if (!isIPv4(ip)) return false;
  const [a,b,c] = ip.split('.').map(Number);
  return a>0 && a<224 && a!==10 && a!==127 && !(a===169 && b===254) &&
    !(a===172 && b>=16 && b<=31) && !(a===100 && b>=64 && b<=127) &&
    !(a===192 && (b===168 || b===0 && (c===0 || c===2) || b===88 && c===99)) &&
    !(a===198 && (b===18 || b===19 || b===51 && c===100)) && !(a===203 && b===0 && c===113);
}

export function remoteRoute(req, session) {
  if (!session.invite || req.headers.host !== session.host) return false;
  const path = req.url;
  if (req.method === 'GET' && ['/app.js','/style.css','/join/'+session.id].includes(path)) return true;
  if (req.headers['x-table-invite'] !== session.secret) return false;
  const prefix = '/api/'+session.id+'/';
  return req.method === 'GET' && path === prefix+'state' ||
    req.method === 'POST' && [prefix+'join',prefix+'act',prefix+'claim'].includes(path);
}

async function openListener(session,handler) {
  const server = http.createServer({requestTimeout:15000,headersTimeout:10000},(req,res)=>{
    if (remoteRoute(req,session)) return handler(req,res,session);
    res.writeHead(404).end();
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'0.0.0.0',resolve));
  return {port:server.address().port,close(){server.close();server.closeAllConnections();}};
}

// Router writes are serialized: a renewal can never recreate a mapping after a stop.
export class RemoteTables {
  constructor(handler,{router=()=>new Client({cacheGateway:true}),listen=openListener,now=Date.now}={}) {
    this.handler=handler; this.router=router; this.listen=listen; this.now=now;
    this.queue=Promise.resolve(); this.notice=null;
  }
  run(fn) {
    const result=this.queue.then(fn);
    this.queue=result.catch(()=>{});
    return result;
  }
  status(id) {
    const s=this.session;
    return {invite:s?.id===id ? s.invite : '', message:this.notice?.id===id ? this.notice.message : ''};
  }
  heartbeat(id) {
    if (this.session?.id===id) this.session.seen=this.now();
  }
  start(id) {
    return this.run(async()=>{
      if (this.session?.id===id) return;
      if (this.session) throw Error('Stop remote play at the other table first.');
      const s={id,secret:randomBytes(24).toString('hex'),client:this.router(),seen:this.now(),invite:''};
      this.session=s; this.notice=null;
      try {
        const ip=await s.client.getPublicIp({signal:timeout()});
        if (!publicIPv4(ip)) throw Error('The router has no public IPv4 address. Use a private network or tunnel for this table.');
        s.listener=await this.listen(s,this.handler);
        // Select an unused external port. Never replace an existing router rule.
        for(let attempt=0;attempt<8;attempt++) {
          const port=randomInt(49152,65536);
          if (!await s.client.getMapping({public:port,protocol:'TCP',signal:timeout()})) {
            s.mapping={public:port,private:s.listener.port,protocol:'TCP',ttl:leaseSeconds,description:'Fiasco'+s.secret.slice(0,12)};
            break;
          }
        }
        if (!s.mapping) throw Error('Could not find a free router port.');
        await this.map(s);
        s.host=ip+':'+s.mapping.public;
        s.invite='http://'+s.host+'/join/'+id+'#'+s.secret;
        s.timer=setInterval(()=>this.tick(s),15000);
        s.timer.unref();
      } catch(e) {
        await this.close(s,'Remote play could not start.');
        throw Error('Remote play unavailable. '+e.message+' Check that the router supports temporary UPnP mappings.');
      }
    });
  }
  owns(s,entry) {
    return entry?.local===true && entry.private?.port===s.listener.port && entry.description===s.mapping.description;
  }
  lookup(s) { return s.client.getMapping({public:s.mapping.public,protocol:'TCP',signal:timeout()}); }
  async map(s) {
    await s.client.createMapping({...s.mapping,signal:timeout()});
    const entry=await this.lookup(s);
    if (!this.owns(s,entry) || !entry.enabled || !(entry.ttl>0 && entry.ttl<=leaseSeconds)) {
      throw Error('The router did not confirm the requested temporary lease.');
    }
    s.renewAt=this.now()+Math.min(45000,entry.ttl*500);
  }
  tick(s) {
    return this.run(async()=>{
      if(this.session!==s) return;
      if(this.now()-s.seen>120000) return this.close(s,'Remote play stopped because the host screen disconnected.');
      if(this.now()<s.renewAt) return;
      try {
        if(!this.owns(s,await this.lookup(s))) throw Error('The port mapping changed.');
        await this.map(s);
      } catch { await this.close(s,'Remote play stopped because the router lease could not be renewed.'); }
    });
  }
  finish(id) {
    const s=this.session;
    if(s?.id!==id || s.ending) return;
    // Let polling phones, including one that just woke up, receive the last ending before closing their link.
    s.ending=setTimeout(()=>this.stop(id,'Remote play ended with the epilogue.'),30000);
    s.ending.unref();
  }
  stop(id,message='Remote play stopped.') {
    return this.run(async()=>{
      const s=this.session;
      if(s && (!id || s.id===id)) await this.close(s,message);
    });
  }
  async close(s,message) {
    s.invite='';
    clearInterval(s.timer); clearTimeout(s.ending);
    s.listener?.close();
    if(s.mapping) {
      try {
        if(this.owns(s,await this.lookup(s))) await s.client.removeMapping({public:s.mapping.public,protocol:'TCP',signal:timeout()});
      } catch { message+=' Router removal was unconfirmed; check the router’s port mappings.'; }
    }
    s.client.close();
    this.notice={id:s.id,message};
    this.session=null;
  }
}
