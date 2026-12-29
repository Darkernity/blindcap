import assert from 'node:assert/strict';
import { Asset, Operation, xdr, nativeToScVal, scValToNative } from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import {
  connect,
  keys,
  addr,
  hex,
  proof,
  raw,
  save,
  rows,
  invoke,
  classic,
} from './net.mjs';
const { a, c, client, binding } = await connect();
const stage = 'onboard',
  prefix = '03-onboarding/',
  line = new Asset('CONF', a.issuer);
const value = BigInt(process.env.DEPOSIT);
assert(value > 0n);
const done = (step) =>
  rows().some((r) => r.stage === stage && r.step === step && r.status === 'SUCCESS');
async function trust(alias) {
  // Horizon /accounts/{id} is returning HTTP 500. Read the exact existing trustline over RPC.
  const accountId = addr(a[alias]).address().accountId();
  const entry = xdr.LedgerKey.trustline(
    new xdr.LedgerKeyTrustLine({ accountId, asset: line.toTrustLineXDRObject() }),
  );
  const params = { keys: [entry.toXDR('base64')] };
  const response = await raw('getLedgerEntries', params);
  save(prefix + alias + '-trustline.json', { params, response });
  const [record] = response.result.entries;
  assert.equal(record.key, params.keys[0]);
  const tl = xdr.LedgerEntryData.fromXDR(record.xdr, 'base64').trustLine();
  const value = BigInt(tl.balance().toString());
  return {
    asset_code: 'CONF', asset_issuer: a.issuer, is_authorized: (tl.flags() & 1) === 1,
    balance: String(value / 10000000n) + '.' + String(value % 10000000n).padStart(7, '0'),
  };
}
const report = { token: c.token, auditorVerified: true, roles: {} };
for (const alias of ['alice', 'agent', 'bob', 'charlie']) {
  const who = a[alias],
    sk = keys(alias, c.token),
    rec = (report.roles[alias] = { address: who });
  const flush = () => save(prefix + 'roles.json', report);
  console.log(alias, '1) allow');
  const allowed = async () =>
    scValToNative(await client.simulate(c.allowlist, 'is_authorized', [addr(who), addr(c.token)]));
  assert.equal(await allowed(), true);
  rec.allowed = true;
  flush();
  console.log(alias, '2) zero trustline');
  const tl = await trust(alias);
  assert(tl?.is_authorized);
  if (alias !== 'alice' || !done('issue')) assert.equal(tl.balance, '0.0000000');
  rec.trustline = tl;
  rec.authorized = scValToNative(await client.simulate(c.underlying, 'authorized', [addr(who)]));
  assert.equal(rec.authorized, true);
  flush();
  console.log(alias, '3) register');
  if (!(await client.confidentialBalance(who))) {
    const w = sdk.buildRegisterWitness(sk, who);
    const p = await proof('register', w);
    rec.proofBytes = p.length;
    rec.verifiedLocally = true;
    await invoke(stage, alias + '_register', alias, c.token, 'register', [
      addr(who),
      xdr.ScVal.scvU32(0),
      sdk.encodeRegisterData(w, p),
    ]);
  } else console.log(alias, 'already registered');
  const acct = await client.confidentialBalance(who);
  assert(
    acct &&
      acct.auditorId === 0 &&
      hex(acct.spendingKey) === hex(sk.Y) &&
      hex(acct.viewingPublicKey) === hex(sk.PVK),
  );
  rec.contractKeysMatch = true;
  rec.auditorId = acct.auditorId;
  rec.registered = true;
  flush();
}
const payment = value / 10000000n + '.' + String(value % 10000000n).padStart(7, '0');
const balance = async (id) => scValToNative(await client.simulate(c.underlying, 'balance', [addr(id)]));
if (!done('issue'))
  await classic(stage, 'issue', 'issuer', [
    Operation.payment({ destination: a.alice, asset: line, amount: payment }),
  ]);
if (!done('deposit')) {
  assert.equal(await balance(a.alice), value);
  await invoke(stage, 'deposit', 'alice', c.token, 'deposit', [
    addr(a.alice),
    addr(a.alice),
    nativeToScVal(value, { type: 'i128' }),
  ]);
}
assert.equal(await balance(a.alice), 0n);
assert.equal(await balance(c.token), value);
if (!done('merge')) await invoke(stage, 'merge', 'alice', c.token, 'merge', [addr(a.alice)]);
const engine = new sdk.StateEngine({
  client,
  keys: keys('alice', c.token),
  address: a.alice,
  fromLedger: binding.ledger,
  store: new sdk.MemoryStore(),
});
const owner = await engine.sync();
assert(owner.registered && owner.spendable.v === value && owner.receiving.v === 0n);
save(prefix + 'balances.json', {
  issued: payment,
  deposit: value,
  pool: await balance(c.token),
  publicOwner: await balance(a.alice),
  ownerSpendable: owner.spendable.v,
  ownerReceiving: owner.receiving.v,
  ledger: owner.syncedLedger,
});
console.log('onboarding verified', c.token, owner.spendable.v.toString());
