import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createServer} from '../server.js';
import {tableId} from '../relay.js';

async function start(t) {
  const root = mkdtempSync(join(tmpdir(),'bad-plan-'));
  writeFileSync(join(root,'index.html'),'<!doctype html><title>Bad Plan</title>');
  const server = createServer({root,joinOrigin:'http://192.168.1.20:4263'}).listen(0);
  await once(server,'listening');
  t.after(() => { server.closeAllConnections(); server.close(); rmSync(root,{recursive:true,force:true}); });
  return 'http://localhost:'+server.address().port;
}
function socket(url) {
  const ws = new WebSocket(url), inbox = [], waiters = [];
  ws.onmessage = e => { inbox.push(JSON.parse(e.data)); waiters.splice(0).forEach(w => w()); };
  const next = async () => { while (!inbox.length) await new Promise(r => waiters.push(r)); return inbox.shift(); };
  return {ws,next,open:once(ws,'open'),send:m => ws.send(JSON.stringify(m))};
}

test('the local server tells phones to join over the LAN without a key, and serves the app', async t => {
  const origin = await start(t);
  assert.deepEqual(await (await fetch(origin+'/config.json')).json(),{lan:true,encrypt:false,joinBase:'http://192.168.1.20:4263/'});
  assert.match(await (await fetch(origin+'/')).text(),/Bad Plan/);
  assert.equal((await fetch(origin+'/../package.json')).status,404);
  assert.equal((await fetch(origin+'/server.js')).status,404);
});

test('a phone and the host screen talk through the local relay', async t => {
  const origin = await start(t);
  const secret = 'c'.repeat(64);
  const relay = origin.replace('http','ws')+'/relay/'+await tableId(secret);
  const tv = socket(relay), phone = socket(relay);
  await tv.open; tv.send({hello:'host',secret});
  assert.deepEqual(await tv.next(),{guests:[]});
  await phone.open; phone.send({hello:'guest'});
  const {welcome,host} = await phone.next();
  assert.equal(host,true);
  assert.deepEqual(await tv.next(),{joined:welcome});
  phone.send({data:'sealed request'});
  assert.deepEqual(await tv.next(),{from:welcome,data:'sealed request'});
  tv.send({to:welcome,data:'sealed reply'});
  assert.deepEqual(await phone.next(),{data:'sealed reply'});
  tv.ws.close(); phone.ws.close();
});
