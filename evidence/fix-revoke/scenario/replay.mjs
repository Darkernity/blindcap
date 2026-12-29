// Read-only replay from deployment with empty memory stores. No saved openings are needed.
import assert from 'node:assert/strict';
import * as sdk from 'stellar-confidential-token-sdk';
import { connect, load, save, keys, addr, auditorSecret, rows, raw } from './net.mjs';
const { a, c, client, binding } = await connect();
const events = await sdk.fetchEvents(client, { startLedger: binding.ledger, contractId: c.token });
const wire = await raw('getEvents', {
  startLedger: binding.ledger,
  filters: [{ type: 'contract', contractIds: [c.token] }],
  pagination: { limit: 200 },
});
save('replay/events.json', wire);
const acquisitions = {},
  checks = [];
const expected = load('b-reopen/result.json').end;
assert(load('b/result.json').ok && load('b-reopen/result.json').ok);
for (const name of ['alice', 'agent', 'bob', 'charlie']) {
  const engine = new sdk.StateEngine({
    client,
    store: new sdk.MemoryStore(),
    address: a[name],
    keys: keys(name, c.token),
    fromLedger: binding.ledger,
  });
  const state = await engine.sync();
  assert(state.registered);
  const balances = { spendable: String(state.spendable.v), receiving: String(state.receiving.v) };
  assert.deepEqual(balances, expected.balances[name]);
  acquisitions[name] = { ...balances, synced: state.syncedLedger, registered: state.registered };
}
assert.equal(await client.spenderDelegation(a.alice, a.agent), null);
assert.equal((await client.simulate(c.token, 'is_frozen', [addr(a.alice)])).b(), false);
assert.equal((await client.simulate(c.token, 'get_existing_roles', [])).vec().length, 0);
assert.equal(
  (await client.simulate(c.token, 'get_mandate', [addr(a.alice), addr(a.agent)])).switch().name,
  'scvVoid',
);
let sum = 0n;
for (const rec of rows().filter((r) => ['set_spender', 'pay', 'pay_exact'].includes(r.step))) {
  const ev = events.events.find((e) => e.txHash === rec.hash);
  assert(ev && ev.ledger === rec.ledger);
  const result = load(rec.stage + '/result.json');
  const ref = rec.step === 'pay_exact' ? result.exactAudit : result.paymentAudit;
  if (rec.step === 'set_spender') {
    const check = sdk.auditSetSpender(auditorSecret(), ev);
    assert.equal(String(check.amount), ref.cap);
    assert.equal(String(check.senderBalance), ref.spendableAfterSet);
  } else {
    const check = sdk.auditSpenderTransfer(auditorSecret(), ev);
    assert(check.channelsAgree);
    assert.equal(String(check.amount), ref.paid);
    assert.equal(String(check.allowance), ref.remaining);
    sum += check.amount;
  }
  checks.push({ txHash: rec.hash, ledger: rec.ledger, type: ev.type, match: true });
}
assert.equal(sum, BigInt(acquisitions.bob.receiving) + BigInt(acquisitions.charlie.receiving));
assert.equal(sum + BigInt(acquisitions.alice.spendable), BigInt(expected.publicSac.pool));
const complete = {
  token: c.token,
  fromLedger: binding.ledger,
  toLedger: events.latestLedger,
  emptyStores: true,
  checks,
  balances: acquisitions,
  paid: sum,
  total: expected.publicSac.pool,
  delegation: null,
  policy: null,
  frozen: false,
  activeRoles: [],
};
save('replay/clean.json', complete);
console.log('Read-only replay PASS', complete);
