import test from 'node:test';
import assert from 'node:assert/strict';
import {RemoteTables,remoteRoute} from '../remote.js';

function fixture(t) {
  const router={
    ip:'93.184.216.34', entry:null, writes:0, removals:0,
    async getPublicIp(){return this.ip;},
    async getMapping(){return this.entry;},
    async createMapping(mapping){
      this.writes++;
      assert.equal(mapping.protocol,'TCP');
      assert.equal(mapping.ttl,120);
      this.entry={private:{port:mapping.private},local:true,description:mapping.description,enabled:true,ttl:this.grant ?? mapping.ttl};
    },
    async removeMapping(){this.removals++;this.entry=null;},close(){}
  };
  const listener={port:56001,closed:false,close(){this.closed=true;}};
  let time=0;
  const manager=new RemoteTables(undefined,{router:()=>router,listen:async()=>listener,now:()=>time});
  t.after(()=>manager.stop());
  return {manager,router,listener,advance:ms=>{time+=ms;}};
}

test('one table, private invite, one mapping; stopping revokes both listener and lease',async t=>{
  const {manager,router,listener}=fixture(t);
  await Promise.all([manager.start('aa'),manager.start('aa')]);
  assert.equal(router.writes,1);
  await assert.rejects(manager.start('bb'),/other table/);
  const s=manager.session;
  const allowed=(method,url,key)=>remoteRoute({method,url,headers:{host:s.host,'x-table-invite':key}},s);
  assert.ok(allowed('GET','/join/aa'));
  assert.ok(allowed('POST','/api/aa/join',s.secret));
  assert.ok(allowed('GET','/api/aa/state',s.secret));
  assert.ok(allowed('POST','/api/aa/claim',s.secret));
  for (const [method,path] of [['GET','/tv/aa'],['GET','/api/bb/state'],['POST','/api/import'],['POST','/api/aa/remote/start'],['POST','/api/aa/seat'],['GET','/api/tables'],['POST','/api/new']]) {
    assert.ok(!allowed(method,path,s.secret));
  }
  assert.ok(!allowed('GET','/api/aa/state','wrong'));
  await manager.stop('bb');
  assert.ok(manager.status('aa').invite);
  await manager.stop('aa');
  assert.ok(listener.closed);
  assert.ok(!allowed('GET','/join/aa'));
  assert.equal(router.removals,1);
});
test('refreshes a live lease and stops after the TV disappears',async t=>{
  const {manager,router,advance}=fixture(t);
  await manager.start('room');
  advance(65000);
  manager.heartbeat('room');
  await manager.tick(manager.session);
  assert.equal(router.writes,2);
  advance(121000);
  await manager.tick(manager.session);
  assert.equal(router.removals,1);
  assert.equal(manager.session,null);
});
test('declines a private WAN or permanent lease',async t=>{
  const {manager,router,listener}=fixture(t);
  router.ip='100.64.1.2';
  await assert.rejects(manager.start('room'),/no public IPv4/);
  assert.equal(router.writes,0);
  router.ip='93.184.216.34';router.grant=0;
  await assert.rejects(manager.start('room'),/temporary lease/);
  assert.equal(router.removals,1);
  assert.ok(listener.closed);
});
test('preserves a replacement mapping and disables the invite',async t=>{
  const {manager,router,advance}=fixture(t);
  await manager.start('room');
  router.entry.description='Other application';
  advance(50000);await manager.tick(manager.session);
  assert.equal(router.removals,0);
  assert.equal(manager.session,null);
});
test('a stop during renewal waits for the router write before removing it',async t=>{
  const {manager,router,advance}=fixture(t);
  await manager.start('room');
  const entered=Promise.withResolvers(),pending=Promise.withResolvers();
  router.createMapping=async()=>{entered.resolve();await pending.promise;};
  advance(50000);
  const renewal=manager.tick(manager.session);
  await entered.promise;
  const closed=manager.stop();
  pending.resolve();
  await Promise.all([renewal,closed]);
  assert.equal(router.entry,null);
});
test('epilogue gives clients a final poll and then closes the mapping',async t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  const {manager,router}=fixture(t);
  await manager.start('room');manager.finish('room');
  assert.ok(manager.status('room').invite);
  t.mock.timers.tick(29000);
  await manager.queue;
  assert.ok(manager.status('room').invite);
  t.mock.timers.tick(1001);
  await manager.queue;
  assert.equal(router.removals,1);
});
