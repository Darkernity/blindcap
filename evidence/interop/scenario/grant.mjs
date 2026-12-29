import assert from 'node:assert/strict';
import { xdr } from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import { addr, proof, simulate, save, load, exists } from '../../../repo/scripts/net.mjs';
import { context } from './state.mjs';

assert(exists('enrollment.json') && !exists('grant.json'));
const {a,c,id,ids,pair,list,cap,conf,auditor,holder,client,snapshot,find,send,policy}=await context('grant');
assert(!find('pay'));
if (!exists('reads/before/state.json')) {
  assert(!find('set_mandate'));
  await snapshot('before',null,null);
}
const start=load('reads/before/state.json').state;
assert(BigInt(start.balances.alice.spendable)>=cap);
for (const r of ['alice','settlement','bob','charlie']) {
  const [listed,frozen,authorized] = await Promise.all([
    policy('grant/'+r+'-policy',ids[r]),
    simulate('reads/grant/'+r+'-freeze',a.alice,c.token,'is_frozen',[addr(ids[r])]),
    simulate('reads/grant/'+r+'-sac',a.alice,c.underlying,'authorized',[addr(ids[r])]),
  ]);
  assert(listed === true && frozen.retval === false && authorized.retval === true);
}
const set = await send('set_mandate','alice',c.token,'set_mandate',[...pair,xdr.ScVal.scvVec(list.map(addr))]);
if (!find('set_spender')) {
  const configured=await snapshot('listed',list,null);
  assert.deepEqual(configured.balances,start.balances);
  const wallet=holder('alice');
  await wallet.sync();
  const sp=await wallet.spendableForProof();
  const w = sdk.buildSetSpenderWitness({keys:conf.alice,v:sp.v,r:sp.r,amount:cap,
    spender:id,yOp:conf.settlement.Y,kAudS:auditor});
  const p = await proof('set_spender',w);
  console.log('set_spender proof locally verified', p.length,'bytes');
  const expiry = await client.latestLedger() + 2000;
  await send('set_spender','alice',c.token,'set_spender',[...pair,xdr.ScVal.scvU32(expiry),sdk.encodeSetSpenderData(w,p)]);
}
const granted = await snapshot('granted',list,cap);
assert.equal(BigInt(granted.balances.alice.spendable),BigInt(start.balances.alice.spendable)-cap);
save('grant.json',{set, grant:find('set_spender'),owner:a.alice,spender:id,list,cap,expiry:granted.expiry});
