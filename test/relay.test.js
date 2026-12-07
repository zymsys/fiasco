import test from 'node:test';
import assert from 'node:assert/strict';
import {receive, closed, relayTable, tableId, closeCodes, limits} from '../relay.js';

// An in-memory socket host, like the local server's.
async function room() {
  const secret = 'a'.repeat(64);
  const members = new Map();
  const r = {id:await tableId(secret),sockets:() => [...members.keys()],meta:s => members.get(s),tag:(s,meta) => members.set(s,meta)};
  const socket = () => {
    const ws = {inbox:[],closedWith:null,send(text) { this.inbox.push(JSON.parse(text)); },close(code) { this.closedWith = code; closed(r,this); members.delete(this); }};
    members.set(ws,{});
    return ws;
  };
  return {r,secret,socket,say:(ws,message) => receive(r,ws,JSON.stringify(message))};
}

test('only the holder of the host secret can host a table', async () => {
  const {secret,socket,say} = await room();
  const impostor = socket();
  await say(impostor,{hello:'host',secret:'b'.repeat(64)});
  assert.equal(impostor.closedWith,closeCodes.badHost);
  const tv = socket();
  await say(tv,{hello:'host',secret});
  assert.deepEqual(tv.inbox,[{guests:[]}]);
});

test('phones reach the host, and the host answers one phone at a time', async () => {
  const {secret,socket,say} = await room();
  const tv = socket(), a = socket(), b = socket();
  await say(a,{hello:'guest'});
  assert.equal(a.inbox[0].host,false);
  await say(tv,{hello:'host',secret});
  const peerA = a.inbox[0].welcome;
  assert.deepEqual(tv.inbox[0],{guests:[peerA]});
  assert.deepEqual(a.inbox[1],{host:true});
  await say(b,{hello:'guest'});
  const peerB = b.inbox[0].welcome;
  assert.deepEqual(tv.inbox.at(-1),{joined:peerB});
  await say(a,{data:'sealed request'});
  assert.deepEqual(tv.inbox.at(-1),{from:peerA,data:'sealed request'});
  await say(tv,{to:peerB,data:'sealed reply'});
  assert.deepEqual(b.inbox.at(-1),{data:'sealed reply'});
  assert.equal(a.inbox.length,2);
  a.close(1000);
  assert.deepEqual(tv.inbox.at(-1),{left:peerA});
});

test('a second host screen takes over, and phones hear when the host leaves', async () => {
  const {secret,socket,say} = await room();
  const old = socket(), phone = socket();
  await say(old,{hello:'host',secret});
  await say(phone,{hello:'guest'});
  const fresh = socket();
  await say(fresh,{hello:'host',secret});
  assert.equal(old.closedWith,closeCodes.replaced);
  await say(phone,{data:'to the new screen'});
  assert.deepEqual(fresh.inbox.at(-1),{from:phone.inbox[0].welcome,data:'to the new screen'});
  assert.equal(old.inbox.some(m => m.data),false);
  assert.deepEqual(phone.inbox.slice(1),[{host:true}]);
  fresh.close(1000);
  assert.deepEqual(phone.inbox.at(-1),{host:false});
  await say(phone,{data:'anyone there?'});
  assert.deepEqual(phone.inbox.at(-1),{host:false});
});

test('the relay refuses oversized messages, unknown greetings, and crowds', async () => {
  const {socket,say,r} = await room();
  const big = socket();
  await receive(r,big,'x'.repeat(limits.message+1));
  assert.equal(big.closedWith,closeCodes.protocol);
  const rude = socket();
  await say(rude,{data:'hi'});
  assert.equal(rude.closedWith,closeCodes.protocol);
  for (let i = 0; i < limits.guests; i++) await say(socket(),{hello:'guest'});
  const extra = socket();
  await say(extra,{hello:'guest'});
  assert.equal(extra.closedWith,closeCodes.full);
});

test('relay addresses name a table and accept only same-site pages', () => {
  const id = 'f'.repeat(32);
  assert.equal(relayTable('https://example.test/relay/'+id,'https://example.test'),id);
  assert.equal(relayTable('https://example.test/relay/'+id,null),id);
  assert.equal(relayTable('https://example.test/relay/'+id,'https://elsewhere.test'),'');
  assert.equal(relayTable('https://example.test/relay/short','https://example.test'),'');
});
