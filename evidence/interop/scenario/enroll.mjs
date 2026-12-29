import assert from 'node:assert/strict';
import * as sdk from 'stellar-confidential-token-sdk';
import { addr, proof, simulate, save, exists, hex } from '../../../repo/scripts/net.mjs';
import { setup } from './setup.mjs';
assert(!exists('enrollment.json'));
const { a, c, client, id, operatorKeys, find, send, policy } = await setup('enrollment');
assert(!find('disallow'));
const sac = await simulate('reads/enrollment/sac',a.admin,c.underlying,'authorized',[addr(id)]);
assert.equal(sac.retval,true);
if (!find('allow')) {
  assert.equal(await policy('enrollment/before-allow'),false);
  assert.equal(await client.confidentialBalance(id),null);
  await send('allow','admin',c.allowlist,'allow',[addr(id), addr(a.admin)]);
}
assert.equal(await policy('enrollment/admitted'),true);
if (!find('enroll')) {
  const w = sdk.buildRegisterWitness(operatorKeys, id);
  const p = await proof('register', w);
  console.log('register proof locally verified', p.length, 'bytes');
  await send('enroll','agent',id,'enroll',[sdk.encodeRegisterData(w,p)]);
}
const acct = await client.confidentialBalance(id);
assert(acct && acct.auditorId === 0 && acct.spendingKey.equals(operatorKeys.Y)
  && acct.viewingPublicKey.equals(operatorKeys.PVK));
const read = await simulate('reads/enrollment/registered',a.agent,c.token,'confidential_balance',[addr(id)]);
assert.equal(read.retval.spending_public_key.toString('hex'),hex(operatorKeys.Y));
assert.equal(read.retval.viewing_public_key.toString('hex'),hex(operatorKeys.PVK));
save('enrollment.json',{account:id, sacAuthorized:sac.retval, admitted:true, auditor:acct.auditorId,
  registeredAtRead:read.ledger, publicKeysMatch:true, allow:find('allow'), enroll:find('enroll')});
console.log('Confidential account registered and verified',id,read.ledger);
