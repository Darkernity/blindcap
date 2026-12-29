// Offline verification reads only the published archive. --live also asks Testnet RPC and Horizon.
import assert from 'node:assert/strict';
import { TransactionBuilder, Keypair, Address, scValToNative, xdr } from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import { NET, VERIFIER, HORIZON, decode, load, rows, raw, save, guard, get, sha } from './net.mjs';

const live = process.argv.includes('--live'),
  saveLive = process.argv.includes('--save');
const list = rows(),
  ids = load('contracts.json'),
  accounts = load('accounts.json'),
  binding = load('02-deploy/binding.json');
assert.equal(ids.token, binding.token);
assert.equal(binding.sdkTarget, ids.token);
assert.equal(binding.code, binding.local);
assert.notEqual(binding.local, binding.original);
assert.equal(binding.verifier, VERIFIER);
assert.equal(ids.verifier, VERIFIER);
const stored = load('02-deploy/token-instance.json');
const entry = xdr.LedgerEntryData.fromXDR(
  stored.response.result.entries[0].xdr,
  'base64',
).contractData();
assert.equal(Address.fromScAddress(entry.contract()).toString(), ids.token);
const inst = entry.val().instance();
assert.equal(inst.executable().wasmHash().toString('hex'), binding.code);
const fields = Object.fromEntries(
  inst.storage().map((x) => [String(scValToNative(x.key())), scValToNative(x.val())]),
);
assert.equal(fields.Verifier, VERIFIER);
assert.equal(fields.Auditor, ids.auditor);
assert.equal(fields.UnderlyingAsset, ids.underlying);
assert.deepEqual(fields.Config, binding.config);
assert.equal(binding.config.policy, ids.allowlist);
assert.equal(binding.config.sac_passthrough, true);
const sc = (s) => scValToNative(xdr.ScVal.fromXDR(s, 'base64'));
const event = load('02-deploy/constructor-events.json').response.result.events.find(
  (e) => e.contractId === ids.token && e.txHash === binding.tx && sc(e.topic[0]) === 'verifier_set',
);
assert(event && sc(event.value).verifier === VERIFIER);
const seen = new Set(),
  summary = [];
const row = (stage, step) => list.find((r) => r.stage === stage && r.step === step);
const envelope = (rec) => TransactionBuilder.fromXDR(load(rec.readback).result.envelopeXdr, NET);
if (live) await guard(false);
for (const rec of list) {
  const { stage, step, hash, ledger, status, source, signatures, calls, readback } = rec;
  assert(!seen.has(hash));
  seen.add(hash);
  const old = load(readback).result,
    expected = { hash, ledger, status, source, signatures, calls };
  assert.deepEqual(decode(old, hash), expected);
  assert.equal(status, 'SUCCESS');
  if (live) {
    const response = await raw('getTransaction', { hash });
    assert.deepEqual(decode(response.result, hash), expected);
    assert.equal(response.result.resultXdr, old.resultXdr);
    if (saveLive) save('recheck/' + hash + '.json', response);
  }
  const tx = envelope(rec);
  if (step !== 'friendbot') {
    assert.equal(signatures, 1);
    assert(Keypair.fromPublicKey(source).verify(tx.hash(), tx.signatures[0].signature()));
  }
  if (step === 'upload_token') assert.equal(sha(tx.operations[0].func.wasm()), binding.code);
  if (step === 'token') {
    assert.equal(hash, binding.tx);
    assert.equal(ledger, binding.ledger);
    assert.equal(
      tx.operations[0].func.createContractV2().executable().wasmHash().toString('hex'),
      binding.code,
    );
  }
  if (['pay', 'pay_exact'].includes(step)) {
    assert.equal(source, accounts.agent);
    assert.equal(calls[0].contract, ids.token);
    assert.equal(calls[0].fn, 'confidential_transfer_from');
    assert(
      tx.operations[0].auth.every(
        (auth) => auth.credentials().switch().name === 'sorobanCredentialsSourceAccount',
      ),
    );
  }
  summary.push({ stage, step, hash, ledger, status });
  console.log([stage, step, hash, ledger, status].join('\t'));
}
assert(list.length > 0);
const checks = [];
function simulation(path, method, code, subject) {
  const j = load(path + '.json'),
    s = j.response.result;
  const tx = TransactionBuilder.fromXDR(j.params.transaction, NET);
  assert.equal(tx.signatures.length, 0);
  const fn = tx.operations[0].func.invokeContract();
  assert.equal(Address.fromScAddress(fn.contractAddress()).toString(), ids.token);
  assert.equal(fn.functionName().toString(), method);
  if (code) assert.equal(sdk.parseContractErrorCode(s.error), code);
  else assert(!s.error && s.results.length === 1);
  const args = fn.args().map((v) => scValToNative(v));
  if (method === 'confidential_transfer_from') {
    assert.equal(tx.source, accounts.agent);
    assert.deepEqual(args.slice(0, 3), [accounts.agent, accounts.alice, subject]);
  } else assert.deepEqual(args.slice(0, 2), [accounts.alice, accounts.agent]);
  checks.push({ path, method, code, ledger: s.latestLedger });
  return { args, value: code ? null : (sc(s.results[0].xdr) ?? null), ledger: s.latestLedger };
}
for (const stage of ['a-control', 'a-policy', 'b', 'b-reopen', 'boundary']) {
  const to = stage === 'b-reopen' ? accounts.charlie : accounts.bob;
  const other = stage === 'b-reopen' ? accounts.bob : accounts.charlie;
  const se = row(stage, 'set_spender'),
    paid = row(stage, 'pay'),
    rev = row(stage, 'revoke_spender');
  assert(se && paid && rev && se.ledger < paid.ledger && paid.ledger < rev.ledger);
  const args = envelope(paid)
    .operations[0].func.invokeContract()
    .args()
    .map((x) => scValToNative(x));
  assert.deepEqual(args.slice(0, 3), [accounts.agent, accounts.alice, to]);
  const policy = (tag) => simulation(stage + '/' + tag, 'get_mandate', null).value;
  assert.equal(policy('initial'), null);
  if (stage !== 'a-control') {
    const allowed = policy('configured');
    assert.deepEqual(
      allowed,
      envelope(row(stage, 'set_mandate'))
        .operations[0].func.invokeContract()
        .args()
        .map((x) => scValToNative(x))[2],
    );
    assert(allowed.includes(to));
    if (stage !== 'boundary') {
      assert.deepEqual(allowed, [to]);
      const denied = simulation(stage + '/denied', 'confidential_transfer_from', 3702, other);
      assert(denied.ledger >= se.ledger && denied.ledger < paid.ledger);
      assert.deepEqual(policy('after-denial'), allowed);
      for (const id of [
        'account-alice',
        'account-agent',
        'account-bob',
        'account-charlie',
        'sac-alice',
        'sac-agent',
        'sac-bob',
        'sac-charlie',
        'sac-pool',
      ]) {
        const value = (tag) =>
          load(stage + '/reads/' + tag + '-' + id + '.json').response.result.results[0].xdr;
        assert.equal(value('after-set'), value('after-denied'));
      }
    } else {
      assert.equal(new Set(allowed).size, 5);
      const six = simulation(stage + '/six', 'set_mandate', 3700).args[2];
      const dup = simulation(stage + '/duplicate', 'set_mandate', 3705).args[2];
      assert.equal(new Set(six).size, 6);
      assert(new Set(dup).size < dup.length);
      assert.deepEqual(policy('after-six'), allowed);
      assert.deepEqual(policy('after-duplicate'), allowed);
      assert(row(stage, 'pay_exact'));
    }
    if (stage === 'a-policy') {
      assert(row(stage, 'clear_mandate'));
      assert.equal(policy('after-clear'), null);
    }
  }
  if (stage === 'b') {
    const ok = simulation('b/valid-control', 'confidential_transfer_from', null, to);
    const invalid = simulation('b/invalid-proof', 'confidential_transfer_from', 3506, to);
    assert(ok.ledger <= invalid.ledger && invalid.ledger < paid.ledger);
    assert.deepEqual(args[3], ok.args[3]);
    const data = (v) => scValToNative(xdr.ScVal.fromXDR(v));
    const left = data(ok.args[3]),
      right = data(invalid.args[3]);
    assert.deepEqual(left.payload, right.payload);
    assert.equal(left.proof.length, right.proof.length);
    assert.equal(left.proof.filter((v, i) => v !== right.proof[i]).length, 1);
  }
  assert.equal(policy('after-revoke'), null);
  assert(
    simulation(stage + '/post-revoke', 'confidential_transfer_from', 3504, to).ledger >= rev.ledger,
  );
}
if (live) {
  const found = new Map();
  for (const [alias, pub] of Object.entries(accounts)) {
    const response = await get(
      HORIZON + '/accounts/' + pub + '/transactions?order=asc&limit=200&include_failed=true',
    );
    const records = response._embedded.records;
    assert(records.length < 200, 'Horizon pagination required');
    if (saveLive) save('horizon/' + alias + '.json', response);
    for (const record of records)
      if (record.ledger >= list[0].ledger && record.ledger <= list.at(-1).ledger)
        found.set(record.hash, record);
  }
  assert.deepEqual(new Set(found.keys()), seen, 'Horizon coverage mismatch');
  for (const r of list) {
    const t = found.get(r.hash);
    assert(t.successful && t.ledger === r.ledger);
  }
  if (saveLive)
    save('recheck/summary.json', {
      time: new Date().toISOString(),
      rpc: summary,
      horizonUnique: found.size,
      checks,
    });
}
console.log(
  'PASS',
  seen.size,
  'transactions,',
  checks.length,
  'archived simulations',
  live ? 'and fresh public readback' : '(offline)',
);
