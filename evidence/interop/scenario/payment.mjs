// Only the first, B-directed call has a sign/submit path. The two controls use new proofs.
import assert from 'node:assert/strict';
import { scValToNative, xdr } from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import { addr, proof, sha, simulate, save, load, exists, raw, auditorSecret } from '../../../repo/scripts/net.mjs';
import { context } from './state.mjs';

assert(exists('grant.json') && !exists('payment.json'));
const {a,c,id,cap,amount,operatorKeys,spender,auditor,conf,list,snapshot,send,find,client}=await context('payment');
assert(!find('revoke_spender') && cap-amount >= amount && amount > 0n);
const paid = cap-amount;
async function makeArgs(label, role, expected) {
  const allowance=await spender.allowanceForProof(a.alice);
  assert.equal(allowance.v,expected);
  const w=sdk.buildSpenderTransferWitness({keys:operatorKeys,allowance,amount,
    pvkRecipient:conf[role].PVK,kAudR:auditor,kAudS:auditor});
  const bytes=await proof('spender_transfer',w);
  const data=sdk.encodeSpenderTransferData(w,bytes);
  save('proofs/'+label+'.json',{spender:id,owner:a.alice,recipient:a[role],amount,readLedger:allowance.ledger,
    inputAllowance:allowance.v,outputAllowance:w.next.v,proofBytes:bytes.length,proofVerifiedLocally:true,
    payloadSha256:sha(data.bytes())});
  console.log(label,'spender_transfer proof locally verified',bytes.length,'bytes');
  return [addr(a[role]),data];
}
if (!find('pay')) {
  const args=await makeArgs('pay','bob',cap);
  await send('pay','agent',id,'pay',args);
}
const rec=find('pay');
const granted=load('reads/granted/state.json').state;
const before=exists('reads/paid/state.json')?load('reads/paid/state.json').state:await snapshot('paid',list,paid);
assert.equal(BigInt(before.balances.bob.receiving),BigInt(granted.balances.bob.receiving)+amount);
for(const role of ['alice','agent','charlie','settlement'])
  assert.equal(granted.fingerprints[role],before.fingerprints[role]);
assert.equal(granted.fingerprints.mandate,before.fingerprints.mandate);
assert.notEqual(granted.fingerprints.delegation,before.fingerprints.delegation);
const grant=find('set_spender');
const params={startLedger:grant.ledger,filters:[{type:'contract',contractIds:[c.token]}],pagination:{limit:100}};
const response=await raw('getEvents',params);
save('events/payment.json',{params,response});
const {events}=await sdk.fetchEvents(client,{startLedger:grant.ledger,contractId:c.token});
function event(row,topics) {
  const e=events.find(e=>e.txHash===row.hash && e.ledger===row.ledger && e.type===topics[0]);
  const wire=response.result.events.find(r=>r.contractId===c.token && r.txHash===row.hash);
  assert(e && wire);
  assert.deepEqual(wire.topic.map(x=>scValToNative(xdr.ScVal.fromXDR(x,'base64'))),topics);
  return e;
}
const audit=auditorSecret();
const se=sdk.auditSetSpender(audit,event(grant,['set_spender',a.alice,id]));
const transfer=sdk.auditSpenderTransfer(audit,event(rec,['spender_transfer',id,a.alice,a.bob]));
assert.equal(se.amount,cap);
assert.equal(transfer.amount,amount);
assert.equal(transfer.allowance,paid);
assert.equal(se.senderBalance,BigInt(before.balances.alice.spendable));
assert(transfer.channelsAgree);
save('events/audit.json',{source:'test auditor (private key excluded)',grant:grant.hash, payment:rec.hash,
  cap:se.amount,amount:transfer.amount,remaining:transfer.allowance,channelsAgree:transfer.channelsAgree});
console.log('Payment and test audit agree',rec.hash, 'remaining',String(paid));
const control=await simulate('simulations/control-b',a.agent,id,'pay',await makeArgs('control-b','bob',paid));
console.log('control to B, unsigned simulation accepted',control.ledger);
const blocked=await simulate('simulations/denied-c',a.agent,id,'pay',await makeArgs('denied-c','charlie',paid),3702);
const after=await snapshot('after-denial',list,paid);
assert.deepEqual(before,after);
assert(blocked.latestLedger <= after.expiry);
assert.equal(blocked.hash,null);
save('payment.json',{payment:rec,token:c.token,call:'pay',nested:'confidential_transfer_from',
  owner:a.alice,operator:a.agent,spender:id,recipient:a.bob,amount,remaining:paid,
  control:{recipient:a.bob,layer:'rpc-simulate',accepted:true,ledger:control.ledger,hash:null},
  offList:{recipient:a.charlie,...blocked,error:'VendorNotAllowed',stateUnchanged:true}});
