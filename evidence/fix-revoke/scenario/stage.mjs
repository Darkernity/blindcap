// Each invocation is one delegation on the same deployment. Confirm actual state after every write.
import assert from 'node:assert/strict';
import { TransactionBuilder, xdr, scValToNative, Keypair } from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import {
  connect,
  load,
  save,
  exists,
  addr,
  hex,
  keys,
  rows,
  simulate,
  invoke,
  proof,
  raw,
  auditorSecret,
  NET,
} from './net.mjs';

const stage = process.argv[2];
const stages = ['b', 'b-reopen'];
assert(stages.includes(stage));
const prefix = stage + '/',
  file = prefix + 'result.json';
const { a, c, client, binding } = await connect();
assert.equal(binding.tx, rows().find(r => r.step === 'token')?.hash);
assert.notEqual(c.token, load('preflight/check.json').priorToken);
if (stage === 'b-reopen') assert(load('b/result.json').ok);
const cap = BigInt(process.env.ALLOWANCE),
  pay = BigInt(process.env.PAYMENT),
  over = BigInt(process.env.OVER);
assert(cap > pay && pay > 0n && over > cap - pay);
const vendors = (process.env.VENDORS ?? 'bob,charlie').split(',');
assert.deepEqual([...vendors].sort(), ['bob', 'charlie']);
const [yes, no] = stage === 'b-reopen' ? [...vendors].reverse() : vendors;
const boundary = stage === 'boundary';
const allowed =
  stage === 'a-control' ? null : boundary ? [a.admin, a.issuer, a.alice, a[no], a[yes]] : [a[yes]];
const pair = [addr(a.alice), addr(a.agent)],
  transfer = 'confidential_transfer_from';
const plan = {
  stage,
  token: c.token,
  owner: a.alice,
  agent: a.agent,
  payee: a[yes],
  other: a[no],
  allowed,
  cap: String(cap),
  pay: String(pay),
};
const report = exists(file) ? load(file) : { plan, started: new Date().toISOString(), ok: false };
assert.deepEqual(report.plan, plan);
assert(!report.ok, 'Already complete. Use a fresh run directory for a new deployment.');
const flush = () => save(file, report);
const prior = (step) => rows().find((r) => r.stage === stage && r.step === step);
const tx = async (step, alias, method, args) =>
  prior(step) ?? (await invoke(stage, step, alias, c.token, method, args));
const roleNames = ['alice', 'agent', 'bob', 'charlie'];
const all = async (names, fn) =>
  Object.fromEntries(await Promise.all(names.map(async (x) => [x, await fn(x)])));
const conf = await all(roleNames, (r) => keys(r, c.token));
const holders = await all(
  roleNames,
  (r) =>
    new sdk.StateEngine({
      client,
      keys: conf[r],
      address: a[r],
      fromLedger: binding.ledger,
      store: new sdk.MemoryStore(),
    }),
);
const agent = new sdk.SpenderWallet({ client, keys: conf.agent, address: a.agent });
const aud = await client.auditorKey(0);
const sc = (x) => scValToNative(xdr.ScVal.fromXDR(x, 'base64'));
const recipientArgs = (list) => [...pair, xdr.ScVal.scvVec(list.map(addr))];
const sync = async (r) => {
  const state = await holders[r].sync();
  assert(state.registered);
  return { spendable: String(state.spendable.v), receiving: String(state.receiving.v) };
};
async function mandate(tag, expected) {
  const r = await simulate(prefix + tag, a.alice, c.token, 'get_mandate', pair);
  if (expected === null) assert.equal(xdr.ScVal.fromXDR(r.sim.results[0].xdr, 'base64').switch().name, 'scvVoid');
  const value = r.retval ?? null;
  assert.deepEqual(value, expected);
  return { readAt: r.ledger, value };
}
async function checkStorage(tag, expected) {
  const key = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
    contract: addr(c.token).address(),
    key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('MandatePolicy'), ...pair]),
    durability: xdr.ContractDataDurability.persistent(),
  }));
  const params = { keys: [key.toXDR('base64')] };
  const response = await raw('getLedgerEntries', params);
  save(prefix + tag + '.json', { params, response });
  const entries = response.result.entries;
  assert.equal(entries.length, expected === null ? 0 : 1);
  if (expected !== null) {
    assert.equal(entries[0].key, params.keys[0]);
    const data = xdr.LedgerEntryData.fromXDR(entries[0].xdr, 'base64').contractData();
    assert.deepEqual(scValToNative(data.val()), expected);
  }
  return { ledger: response.result.latestLedger, entries: entries.length };
}
async function preflight() {
  const roles = {};
  for (const role of roleNames) {
    const id = a[role],
      arg = [addr(id)];
    const [acct, frozen, listed, sac] = await Promise.all([
      client.confidentialBalance(id),
      client.simulate(c.token, 'is_frozen', arg),
      client.simulate(c.allowlist, 'is_authorized', [...arg, addr(c.token)]),
      client.simulate(c.underlying, 'authorized', arg),
    ]);
    assert(
      acct &&
        acct.auditorId === 0 &&
        acct.spendingKey.equals(conf[role].Y) &&
        acct.viewingPublicKey.equals(conf[role].PVK),
    );
    assert(frozen.b() === false && listed.b() === true && sac.b() === true);
    roles[role] = {
      address: id,
      registered: true,
      auditorId: acct.auditorId,
      frozen: frozen.b(),
      allowlisted: listed.b(),
      sacAuthorized: sac.b(),
    };
  }
  return roles;
}
// Compare absolute balances against the pool at every checkpoint, including rejected calls.
async function snapshot(tag) {
  const ids = { ...a, pool: c.token };
  const balances = await all(roleNames, sync);
  const publicSac = await all([...roleNames, 'pool'], async (r) => {
    const res = await simulate(prefix + 'reads/' + tag + '-sac-' + r, a.alice, c.underlying, 'balance', [
      addr(ids[r]),
    ]);
    return String(res.retval);
  });
  const points = await all(roleNames, async (r) => {
    const res = await simulate(
      prefix + 'reads/' + tag + '-account-' + r,
      a.alice,
      c.token,
      'confidential_balance',
      [addr(a[r])],
    );
    return {
      spendable: res.retval.spendable_commitment.toString('hex'),
      receiving: res.retval.receiving_commitment.toString('hex'),
    };
  });
  const [owner, spender, active] = await Promise.all([
    holders.alice.delegation(a.agent),
    agent.allowance(a.alice),
    client.isSpender(a.alice, a.agent),
  ]);
  assert.equal(owner?.v, spender?.v);
  assert.equal(active, spender !== null);
  const allowance = spender
    ? {
        value: String(spender.v),
        commitment: hex(spender.cA),
        salt: String(spender.sigmaA),
        expiry: spender.liveUntilLedger,
      }
    : null;
  const total = Object.values(balances).reduce(
    (sum, b) => sum + BigInt(b.spendable) + BigInt(b.receiving),
    spender?.v ?? 0n,
  );
  assert.equal(
    String(total),
    publicSac.pool,
    'HALT: balances plus active allowance must equal the pool',
  );
  assert.equal(publicSac.pool, load('03-onboarding/balances.json').pool);
  for (const r of roleNames) assert.equal(publicSac[r], '0');
  return { balances, points, publicSac, allowance, active, total: String(total) };
}
async function paymentData(role, amount) {
  const live = await agent.allowanceForProof(a.alice);
  const w = sdk.buildSpenderTransferWitness({
    keys: conf.agent,
    allowance: live,
    amount,
    pvkRecipient: conf[role].PVK,
    kAudR: aud,
    kAudS: aud,
  });
  const bytes = await proof('spender_transfer', w);
  const args = [addr(a.agent), addr(a.alice), addr(a[role]), sdk.encodeSpenderTransferData(w, bytes)];
  return { args, bytes, w };
}
async function localOver(amount) {
  const live = await agent.allowanceForProof(a.alice);
  assert(amount > live.v);
  try {
    sdk.buildSpenderTransferWitness({
      keys: conf.agent,
      allowance: live,
      amount,
      pvkRecipient: conf[yes].PVK,
      kAudR: aud,
      kAudS: aud,
    });
  } catch (e) {
    assert.equal(e.message, 'transfer amount exceeds the allowance');
    return {
      attempt: String(amount),
      remaining: String(live.v),
      layer: 'local-witness',
      message: e.message,
      hash: null,
    };
  }
  throw Error('SDK accepted an amount over budget');
}
function paidArgs(rec) {
  const t = TransactionBuilder.fromXDR(load(rec.readback).result.envelopeXdr, NET);
  assert.equal(t.source, a.agent);
  assert.equal(t.signatures.length, 1);
  assert(Keypair.fromPublicKey(a.agent).verify(t.hash(), t.signatures[0].signature()));
  const op = t.operations[0];
  assert(
    op.auth.every((auth) => auth.credentials().switch().name === 'sorobanCredentialsSourceAccount'),
  );
  const args = op.func.invokeContract().args();
  assert.deepEqual(
    args.slice(0, 3).map((v) => scValToNative(v)),
    [a.agent, a.alice, a[yes]],
  );
  return args;
}
async function audit(rec, amount, remaining, label) {
  const se = report.setSpender;
  const params = {
    startLedger: se.ledger,
    filters: [{ type: 'contract', contractIds: [c.token] }],
    pagination: { limit: 100 },
  };
  const response = await raw('getEvents', params);
  save(prefix + label + '-events.json', { params, response });
  const { events } = await sdk.fetchEvents(client, { startLedger: se.ledger, contractId: c.token });
  const find = (r, kind) => {
    const ev = events.find((e) => e.txHash === r.hash && e.type === kind && e.ledger === r.ledger);
    const wire = response.result.events.find(
      (e) => e.contractId === c.token && e.txHash === r.hash && sc(e.topic[0]) === kind,
    );
    assert(ev && wire);
    const fields = Object.keys(sc(wire.value));
    assert(!fields.some((f) => ['amount', 'allowance', 'balance'].includes(f)));
    return { ev, fields, topics: wire.topic.map(sc) };
  };
  const s = find(se, 'set_spender'),
    t = find(rec, 'spender_transfer');
  const secret = auditorSecret(),
    escrow = sdk.auditSetSpender(secret, s.ev),
    paid = sdk.auditSpenderTransfer(secret, t.ev);
  assert.deepEqual(t.topics, ['spender_transfer', a.agent, a.alice, a[yes]]);
  assert.deepEqual(s.topics, ['set_spender', a.alice, a.agent]);
  assert.equal(escrow.amount, cap);
  assert.equal(escrow.senderBalance, BigInt(report.afterSet.balances.alice.spendable));
  assert.equal(paid.amount, amount);
  assert.equal(paid.allowance, remaining);
  assert(paid.channelsAgree);
  return {
    setHash: se.hash,
    transferHash: rec.hash,
    cap: String(escrow.amount),
    spendableAfterSet: String(escrow.senderBalance),
    paid: String(paid.amount),
    remaining: String(paid.allowance),
    channelsAgree: paid.channelsAgree,
    setFields: s.fields,
    transferFields: t.fields,
    topics: t.topics,
  };
}
console.log('Starting', stage);
if (!report.before) {
  report.preconditions = await preflight();
  report.initialPolicy = await mandate('initial', null);
  report.before = await snapshot('before');
  assert(!report.before.active);
  assert(BigInt(report.before.balances.alice.spendable) >= cap);
  flush();
}
if (allowed && !report.policy) {
  report.setMandate = await tx('set_mandate', 'alice', 'set_mandate', recipientArgs(allowed));
  report.policy = await mandate('configured', allowed);
  flush();
}
if (boundary && !report.limitChecks) {
  const checks = {};
  for (const [label, list, code] of [
    ['six', [...allowed, a.agent], 3700],
    ['duplicate', [a[yes], a[yes]], 3705],
  ]) {
    const rejection = await simulate(
      prefix + label,
      a.alice,
      c.token,
      'set_mandate',
      recipientArgs(list),
      code,
    );
    checks[label] = { list, rejection, unchanged: await mandate('after-' + label, allowed) };
  }
  report.limitChecks = checks;
  flush();
}
if (!prior('set_spender')) {
  const sp = await holders.alice.spendableForProof();
  const w = sdk.buildSetSpenderWitness({
    keys: conf.alice,
    v: sp.v,
    r: sp.r,
    amount: cap,
    spender: a.agent,
    yOp: conf.agent.Y,
    kAudS: aud,
  });
  const p = await proof('set_spender', w);
  const expiry = (await client.latestLedger()) + 20000;
  await tx('set_spender', 'alice', 'set_spender', [
    ...pair,
    xdr.ScVal.scvU32(expiry),
    sdk.encodeSetSpenderData(w, p),
  ]);
}
report.setSpender = prior('set_spender');
const opening = BigInt(report.before.balances.alice.spendable);
if (!report.afterSet) {
  const set = await snapshot('after-set');
  assert.equal(set.allowance.value, String(cap));
  assert.equal(BigInt(set.balances.alice.spendable), opening - cap);
  assert.notEqual(set.points.alice.spendable, report.before.points.alice.spendable);
  report.afterSet = set;
  flush();
}
async function checkOffList(previous) {
  if (report.denied) return;
  const { args, bytes } = await paymentData(no, pay);
  const rejection = await simulate(prefix + 'denied', a.agent, c.token, transfer, args, 3702);
  const after = await snapshot('after-denied');
  assert.deepEqual(after, previous);
  report.denied = {
    recipient: a[no],
    attempt: String(pay),
    proofVerifiedLocally: true,
    proofBytes: bytes.length,
    rejection,
    after,
    policy: await mandate('after-denial', allowed),
    stateUnchanged: true,
  };
  flush();
}
if (stage === 'b-reopen') await checkOffList(report.afterSet);
if (!prior('pay')) {
  const { args, bytes, w } = await paymentData(yes, pay);
  if (stage === 'b') {
    // D-04. Test the verifier's normal rejection path before spending this allowance.
    // Neither control uses submit(). Only the original valid call below can be signed.
    const control = await simulate(prefix + 'valid-control', a.agent, c.token, transfer, args);
    const invalid = Uint8Array.from(bytes);
    invalid[128] ^= 1;
    const invalidArgs = [...args.slice(0, 3), sdk.encodeSpenderTransferData(w, invalid)];
    const negative = await simulate(
      prefix + 'invalid-proof',
      a.agent,
      c.token,
      transfer,
      invalidArgs,
      3506,
    );
    report.e2 = { controlLedger: control.ledger, negative, submitted: false };
    flush();
  }
  await tx('pay', 'agent', transfer, args);
}
report.payment = prior('pay');
const args = paidArgs(report.payment);
const remain = cap - pay;
if (!report.paymentAudit) {
  const paid = await snapshot('after-pay');
  assert.equal(paid.allowance.value, String(remain));
  assert.notEqual(paid.allowance.commitment, report.afterSet.allowance.commitment);
  assert.notEqual(paid.allowance.salt, report.afterSet.allowance.salt);
  assert.notEqual(paid.points[yes].receiving, report.afterSet.points[yes].receiving);
  assert.deepEqual(paid.points[no], report.afterSet.points[no]);
  assert.deepEqual(paid.points.alice, report.afterSet.points.alice);
  const delta = BigInt(paid.balances[yes].receiving) - BigInt(report.before.balances[yes].receiving);
  assert.equal(delta, pay);
  report.afterPay = paid;
  report.paymentAudit = await audit(report.payment, delta, remain, 'paid');
  report.paymentAudit.signatureVerified = true;
  report.paymentAudit.recipientDelta = String(delta);
  flush();
  console.log(stage, 'dual-channel audit PASS', delta.toString(), remain.toString());
}
if (stage === 'b') await checkOffList(report.afterPay);
if (!report.localBoundary) {
  const negative = await localOver(remain + 1n);
  const overAttempt = stage === 'a-control' ? await localOver(over) : undefined;
  assert.equal((await agent.allowance(a.alice)).v, remain);
  report.localBoundary = { negative, overAttempt };
  flush();
}
if (stage === 'a-policy' && !report.cleared) {
  report.clearMandate = await tx('clear_mandate', 'alice', 'clear_mandate', pair);
  report.cleared = await mandate('after-clear', null);
  assert.equal((await agent.allowance(a.alice)).v, remain);
  report.cleared.allowanceBeforeRevoke = String(remain);
  flush();
}
if (boundary && !report.exactAudit) {
  if (!prior('pay_exact')) {
    const exact = await paymentData(yes, remain);
    await tx('pay_exact', 'agent', transfer, exact.args);
  }
  report.exact = prior('pay_exact');
  paidArgs(report.exact);
  const after = await snapshot('exact');
  assert.equal(after.allowance.value, '0');
  assert.equal(
    BigInt(after.balances[yes].receiving) - BigInt(report.afterPay.balances[yes].receiving),
    remain,
  );
  report.afterExact = after;
  report.exactAudit = await audit(report.exact, remain, 0n, 'exact');
  flush();
}
let retryArgs = args;
if (stage === 'b') {
  const owner = addr(a.alice), admin = addr(a.admin);
  const freezer = xdr.ScVal.scvSymbol('freezer'), clawback = xdr.ScVal.scvSymbol('clawback');
  const forceArgs = [...pair, owner];
  if (!report.retryControl) {
    // Generate a second payment against the *remaining* live allowance. Never sign it.
    const live = await paymentData(yes, pay);
    const ctrl = await simulate(prefix + 'retry-control', a.agent, c.token, transfer, live.args);
    report.retryControl = { ledger: ctrl.ledger, amount: String(pay), signed: false };
    report.keyBefore = await checkStorage('storage-before', allowed);
    flush();
  }
  retryArgs = TransactionBuilder.fromXDR(load(prefix + 'retry-control.json').params.transaction, NET)
    .operations[0].func.invokeContract().args();
  if (!report.noRole) {
    report.noRole = await simulate(prefix + 'no-role', a.alice, c.token, 'force_revoke_spender', forceArgs, 2000);
    flush();
  }
  await tx('grant_freezer', 'admin', 'grant_role', [admin, freezer, admin]);
  await tx('grant_clawback', 'admin', 'grant_role', [owner, clawback, admin]);
  if (!report.notFrozen) {
    report.notFrozen = await simulate(prefix + 'not-frozen', a.alice, c.token, 'force_revoke_spender', forceArgs, 3604);
    report.policyPreserved = await mandate('before-freeze', allowed);
    flush();
  }
  await tx('freeze', 'admin', 'freeze', [owner, admin]);
  report.revoke = await tx('force_revoke_spender', 'alice', 'force_revoke_spender', forceArgs);
  if (!report.frozenRetry) {
    report.finalPolicy = await mandate('after-revoke', null);
    report.keyAfter = await checkStorage('storage-after', null);
    assert.equal((await simulate(prefix + 'frozen', a.alice, c.token, 'is_frozen', [owner])).retval, true);
    assert.equal((await simulate(prefix + 'is-spender', a.alice, c.token, 'is_spender', pair)).retval, false);
    report.frozenRetry = await simulate(prefix + 'retry-frozen', a.agent, c.token, transfer, retryArgs, 3601);
    flush();
  }
  await tx('unfreeze', 'admin', 'unfreeze', [owner, admin]);
  assert.equal((await simulate(prefix + 'unfrozen', a.alice, c.token, 'is_frozen', [owner])).retval, false);
} else {
  report.keyBefore = await checkStorage('storage-before', allowed);
  report.revoke = await tx('revoke_spender', 'alice', 'revoke_spender', pair);
  report.finalPolicy = await mandate('after-revoke', null);
  report.keyAfter = await checkStorage('storage-after', null);
}
const end = await snapshot('revoked');
assert.equal(end.active, false);
assert.equal(end.allowance, null);
assert.equal(BigInt(end.balances.alice.spendable), opening - (boundary ? cap : pay));
const folded = BigInt(end.balances.alice.spendable) - BigInt(report.afterPay.balances.alice.spendable);
assert.equal(folded, boundary ? 0n : remain);
if (folded > 0n) assert.notEqual(end.points.alice.spendable, report.afterPay.points.alice.spendable);
assert.equal(
  opening - BigInt(end.balances.alice.spendable),
  BigInt(end.balances[yes].receiving) - BigInt(report.before.balances[yes].receiving),
);
assert.deepEqual(report.before.publicSac, end.publicSac);
await assert.rejects(() => agent.allowanceForProof(a.alice), { name: 'DelegationNotFoundError' });
const post = await simulate(prefix + 'post-revoke', a.agent, c.token, transfer, retryArgs, 3504);
report.postRevoke = { local: 'DelegationNotFoundError', simulation: post };
if (stage === 'b') {
  await tx('remove_clawback', 'admin', 'revoke_role', [addr(a.alice), xdr.ScVal.scvSymbol('clawback'), addr(a.admin)]);
  await tx('remove_freezer', 'admin', 'renounce_role', [xdr.ScVal.scvSymbol('freezer'), addr(a.admin)]);
  const roles = await simulate(prefix + 'roles-after', a.admin, c.token, 'get_existing_roles', []);
  assert.deepEqual(roles.retval, []);
  report.rolesAfter = { ledger: roles.ledger, value: roles.retval };
}
report.end = end;
report.folded = String(folded);
report.conserved = true;
report.finished = new Date().toISOString();
report.ok = true;
flush();
console.log(
  stage,
  'PASS owner',
  end.balances.alice.spendable,
  'folded',
  report.folded,
  'total',
  end.total,
);
