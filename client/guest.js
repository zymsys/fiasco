import {sealer, relayUrl, RelayLink} from './channel.js';

// A phone's connection to the shared screen. Requests get replies; the host also pushes each new view.
export async function joinTable({base,id,key,token,onState,onStatus,onBuild = () => {}}) {
  const sealed = await sealer(key);
  const pending = new Map();
  let count = 0, host = false;
  function failAll(message) {
    for (const [n,p] of pending) { clearTimeout(p.timer); p.reject(Error(message)); pending.delete(n); }
  }
  async function onMessage(m) {
    if ('welcome' in m || 'host' in m) {
      host = !!m.host;
      onStatus({online:true,host});
      if (host) request('state').then(onState,() => {});
      else failAll('The shared screen is offline. Waiting for it to return…');
      return;
    }
    if (typeof m.data !== 'string') return;
    let message;
    try { message = JSON.parse(await sealed.open(m.data)); } catch { return; }
    if (message.build) onBuild(message.build);
    if (message.state) return onState(message.state);
    const waiting = pending.get(message.n);
    if (!waiting) return;
    pending.delete(message.n); clearTimeout(waiting.timer);
    if ('error' in message) waiting.reject(Error(message.error));
    else waiting.resolve(message.reply);
  }
  function onLinkStatus(status) {
    host = false;
    failAll('Reconnecting to the table…');
    onStatus(status);
  }
  const link = new RelayLink({url:relayUrl(base,id),hello:{hello:'guest'},onMessage,onStatus:onLinkStatus});
  async function request(route,action) {
    const n = ++count;
    const data = await sealed.seal(JSON.stringify({n,route,action,token:token()}));
    return new Promise((resolve,reject) => {
      if (!host) return reject(Error('The shared screen is offline. Waiting for it to return…'));
      const timer = setTimeout(() => { pending.delete(n); reject(Error('The shared screen did not answer. Try again.')); },10000);
      pending.set(n,{resolve,reject,timer});
      if (!link.send({data})) { pending.delete(n); clearTimeout(timer); reject(Error('Reconnecting to the table…')); }
    });
  }
  return {request,wake:() => link.wake()};
}
