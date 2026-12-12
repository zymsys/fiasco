import test from 'node:test';
import assert from 'node:assert/strict';
import './decks.js';
import {Tables} from '../table.js';
import {tableId} from '../relay.js';

function host({stored = {}} = {}) {
  let time = 0, saved = stored;
  const tables = new Tables({load:() => structuredClone(saved),save:all => { saved = structuredClone(all); },now:() => time});
  return {tables,advance:ms => { time += ms; },saved:() => saved};
}
async function seated(tables,n = 3) {
  const id = await tables.create();
  const tokens = [];
  for (let i = 0; i < n; i++) tokens.push(tables.request(id,{route:'join',action:{name:'Seat '+i}}).reply.token);
  return {id,tokens};
}

test('a new table is addressed by its host secret and carries a fresh encryption key', async () => {
  const {tables,saved} = host();
  const id = await tables.create();
  const table = saved()[id];
  assert.equal(id,await tableId(table.secret));
  assert.match(table.key,/^[A-Za-z0-9_-]{43}$/);
  const plain = await tables.create({encrypt:false});
  assert.equal(saved()[plain].key,'');
});

test('phones join and play through requests, and each sees only its own hand', async () => {
  const {tables} = host();
  const {id,tokens} = await seated(tables);
  const rev = tables.viewFor(id,tokens[0]).rev;
  const result = tables.request(id,{route:'act',token:tokens[0],action:{type:'start',playset:'Last Broadcast',engine:'Bad Plan Engine',rev}});
  assert.equal(result.changed,true);
  assert.equal(tables.viewFor(id,tokens[1]).seat,1);
  assert.ok(tables.viewFor(id,tokens[1]).hand.length > 0);
  assert.equal(tables.hostView(id).hand,undefined);
  assert.equal(tables.request(id,{route:'state',token:'not a seat'}).reply.hand,undefined);
});

test('a stale action is refused after the table moves on', async () => {
  const {tables} = host();
  const {id,tokens} = await seated(tables);
  const rev = tables.viewFor(id,tokens[0]).rev;
  tables.request(id,{route:'act',token:tokens[1],action:{type:'remove',who:1,rev}});
  assert.throws(() => tables.request(id,{route:'act',token:tokens[0],action:{type:'remove',who:2,rev}}),/table has changed/);
});

test('a rejoin code works once, expires after 15 minutes, and signs the old device out', async () => {
  const {tables,advance} = host();
  const {id,tokens} = await seated(tables);
  assert.throws(() => tables.hostSeatCode(id,1),/seated player/);
  tables.request(id,{route:'act',token:tokens[0],action:{type:'start',playset:'Last Broadcast',engine:'Bad Plan Engine',rev:tables.viewFor(id,'').rev}});
  const {name,code} = tables.hostSeatCode(id,1);
  assert.equal(name,'Seat 1');
  const fresh = tables.request(id,{route:'claim',action:{code}}).reply.token;
  assert.equal(tables.viewFor(id,fresh).seat,1);
  assert.equal(tables.viewFor(id,tokens[1]).seat,-1);
  assert.throws(() => tables.request(id,{route:'claim',action:{code}}),/expired/);
  const late = tables.hostSeatCode(id,2).code;
  advance(15*60*1000+1);
  assert.throws(() => tables.request(id,{route:'claim',action:{code:late}}),/expired/);
});

test('saved tables survive a reload, and another window’s table is kept', async () => {
  const first = host();
  const {id} = await seated(first.tables);
  const second = new Tables({load:first.saved,save:() => {}});
  assert.deepEqual(second.list().map(t => t.id),[id]);
  const other = await first.tables.create();
  // A window opened before `other` existed saves its own table without losing `other`.
  const stale = new Tables({load:() => first.saved(),save:all => assert.ok(other in all && id in all),now:() => 0});
  stale.tables = {[id]:first.saved()[id]};
  stale.request(id,{route:'join',action:{name:'Late'}});
  assert.throws(() => first.tables.get('0'.repeat(32)),/not found/);
});
