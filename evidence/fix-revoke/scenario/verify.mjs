// Offline verification reads only the published archive. --live also asks Testnet RPC and Horizon.
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
const wasm = fs.readFileSync(new URL('../local/blindcap_token.wasm', import.meta.url));
assert.equal(sha(wasm), binding.code);
assert.equal(wasm.length, binding.bytes);
const remote = load('02-deploy/wasm-readback.json').response.result.entries[0];
const code = xdr.LedgerEntryData.fromXDR(remote.xdr, 'base64').contractCode();
assert.equal(code.hash().toString('hex'), binding.code);
assert(wasm.equals(code.code()));
assert.notEqual(ids.token, load('preflight/check.json').priorToken);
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
const metaChecks = [], removals = [];
// Compare full v4 metadata, retaining multiplicity per operation and ordered contract events.
// Different RPC reads can report different local execution times and change-list ordering.
function normalizeMeta(b64) {
  const decoded = xdr.TransactionMeta.fromXDR(b64, 'base64');
  assert.equal(decoded.switch(), 4);
  const m = decoded.value(), executionNanos = [], order = [];
  for (const op of m.operations()) {
    order.push(op.changes().map(change => sha(change.toXDR())));
    op.changes().sort((a, b) => Buffer.compare(a.toXDR(), b.toXDR()));
  }
  for (const item of m.diagnosticEvents()) {
    const body = item.event().body().value();
    const topic = body.topics();
    if (topic.length === 2 && topic[0].switch().name === 'scvSymbol' &&
        topic[1].switch().name === 'scvSymbol' && scValToNative(topic[0]) === 'core_metrics' &&
        scValToNative(topic[1]) === 'invoke_time_nsecs') {
      executionNanos.push(String(scValToNative(body.data())));
      body.data(xdr.ScVal.scvVoid());
    }
  }
  return { canonical: sha(decoded.toXDR()), executionNanos, order: sha(JSON.stringify(order)) };
}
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
    assert.equal(response.result.envelopeXdr, old.envelopeXdr);
    assert.equal(response.result.resultXdr, old.resultXdr);
    const a = normalizeMeta(old.resultMetaXdr), b = normalizeMeta(response.result.resultMetaXdr);
    assert.equal(a.canonical, b.canonical);
    metaChecks.push({hash, canonical: a.canonical, identicalRaw: old.resultMetaXdr === response.result.resultMetaXdr,
      orderChanged: a.order !== b.order, executionNanos: [a.executionNanos, b.executionNanos]});
    if (saveLive) save('recheck/' + hash + '.json', response);
  }
  const tx = envelope(rec);
  if (step !== 'friendbot') {
    assert.equal(signatures, 1);
    assert(Keypair.fromPublicKey(source).verify(tx.hash(), tx.signatures[0].signature()));
  }
  if (step === 'upload_token') assert(wasm.equals(tx.operations[0].func.wasm()));
  if (stage !== 'deploy' && step !== 'issue') assert.equal(calls[0].contract, ids.token);
  assert(!calls.some(op => ['createAccount', 'clear_mandate'].includes(op.fn)));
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
  } else if (method === 'is_frozen') assert.deepEqual(args, [accounts.alice]);
  else if (method === 'get_existing_roles') assert.deepEqual(args, []);
  else if (method === 'force_revoke_spender') {
    assert.equal(tx.source, accounts.alice);
    assert.deepEqual(args, [accounts.alice, accounts.agent, accounts.alice]);
  } else assert.deepEqual(args.slice(0, 2), [accounts.alice, accounts.agent]);
  if (!code && method === 'get_mandate' && sc(s.results[0].xdr) == null)
    assert.equal(xdr.ScVal.fromXDR(s.results[0].xdr, 'base64').switch().name, 'scvVoid');
  checks.push({ path, method, code, ledger: s.latestLedger });
  return { args, value: code ? null : (sc(s.results[0].xdr) ?? null), ledger: s.latestLedger };
}
for (const stage of ['b', 'b-reopen']) {
  const to = stage === 'b-reopen' ? accounts.charlie : accounts.bob;
  const other = stage === 'b-reopen' ? accounts.bob : accounts.charlie;
  const se = row(stage, 'set_spender'),
    paid = row(stage, 'pay'),
    rev = row(stage, stage === 'b' ? 'force_revoke_spender' : 'revoke_spender');
  assert(se && paid && rev && se.ledger < paid.ledger && paid.ledger < rev.ledger);
  const policyTx = row(stage, 'set_mandate');
  assert(policyTx.ledger < se.ledger && se.source === accounts.alice && policyTx.source === accounts.alice);
  for (const r of [se, policyTx]) {
    assert.equal(r.calls[0].fn, r.step);
    const call = envelope(r).operations[0].func.invokeContract();
    assert.deepEqual(call.args().slice(0,2).map(x => scValToNative(x)), [accounts.alice, accounts.agent]);
  }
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
      if (stage === 'b') assert(denied.ledger >= paid.ledger && denied.ledger < rev.ledger);
      else assert(denied.ledger >= se.ledger && denied.ledger < paid.ledger);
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
        assert.equal(value(stage === 'b' ? 'after-pay' : 'after-set'), value('after-denied'));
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
  const read = simulation(stage + '/after-revoke', 'get_mandate', null);
  assert.equal(read.value, null);
  assert(read.ledger >= rev.ledger);
  const post = simulation(stage + '/post-revoke', 'confidential_transfer_from', 3504, to);
  assert(post.ledger >= read.ledger);
  assert.equal(rev.source, accounts.alice);
  assert.equal(rev.calls[0].fn, rev.step);
  const pair = [accounts.alice, accounts.agent];
  const callArgs = r => envelope(r).operations[0].func.invokeContract().args().map(x => scValToNative(x));
  assert.deepEqual(callArgs(rev), stage === 'b' ? [...pair, accounts.alice] : pair);
  const before = load(stage + '/storage-before.json'), after = load(stage + '/storage-after.json');
  assert.deepEqual(before.params, after.params);
  const key = xdr.LedgerKey.fromXDR(before.params.keys[0], 'base64').contractData();
  assert.equal(Address.fromScAddress(key.contract()).toString(), ids.token);
  assert.deepEqual(scValToNative(key.key()), ['MandatePolicy', ...pair]);
  assert.equal(key.durability().name, 'persistent');
  const pre = before.response.result, final = after.response.result;
  assert(pre.latestLedger < rev.ledger && final.latestLedger >= rev.ledger);
  assert.equal(pre.entries[0].key, before.params.keys[0]);
  assert.deepEqual(scValToNative(xdr.LedgerEntryData.fromXDR(pre.entries[0].xdr, 'base64').contractData().val()), [to]);
  assert.deepEqual(final.entries, []);
  const opMeta = xdr.TransactionMeta.fromXDR(load(rev.readback).result.resultMetaXdr, 'base64')
    .value().operations()[0];
  const removed = opMeta.changes()
    .filter(x => x.switch().name === 'ledgerEntryRemoved' && x.value().switch().name === 'contractData')
    .map(x => {
      const data = x.value().contractData();
      assert.equal(Address.fromScAddress(data.contract()).toString(), ids.token);
      assert.equal(data.durability().name, 'persistent');
      return scValToNative(data.key());
    }).sort((a,b) => a[0].localeCompare(b[0]));
  assert.deepEqual(removed, [['Delegation', ...pair], ['MandatePolicy', ...pair]]);
  const topics = opMeta.events().map(e => e.body().value().topics().map(t => scValToNative(t)));
  assert.deepEqual(topics, [['revoke_spender', ...pair]]);
  removals.push({ method: rev.step, hash: rev.hash, ledger: rev.ledger, token: ids.token, removed, topics,
    getMandate: { ledger: read.ledger, type: 'scvVoid', value: null },
    key: { before: pre.latestLedger, after: final.latestLedger, remainingEntries: final.entries.length } });
  if (stage === 'b') {
    const cold = row(stage, 'freeze'), warm = row(stage, 'unfreeze');
    assert(cold.ledger < rev.ledger && rev.ledger <= read.ledger && read.ledger < warm.ledger);
    assert(warm.ledger <= post.ledger && post.ledger < row('b-reopen', 'set_mandate').ledger);
    const noRole = simulation('b/no-role', rev.step, 2000);
    const notFrozen = simulation('b/not-frozen', rev.step, 3604);
    assert(noRole.ledger < row('b','grant_clawback').ledger && notFrozen.ledger < cold.ledger);
    assert.deepEqual(policy('before-freeze'), [to]);
    assert.equal(simulation('b/is-spender', 'is_spender', null).value, false);
    assert.equal(simulation('b/frozen', 'is_frozen', null).value, true);
    assert.equal(simulation('b/unfrozen', 'is_frozen', null).value, false);
    const ctrl = simulation('b/retry-control', 'confidential_transfer_from', null, to);
    const frozen = simulation('b/retry-frozen', 'confidential_transfer_from', 3601, to);
    assert(paid.ledger <= ctrl.ledger && ctrl.ledger < cold.ledger);
    assert(frozen.ledger >= read.ledger && frozen.ledger < warm.ledger);
    assert.deepEqual(ctrl.args, frozen.args);
    assert.deepEqual(ctrl.args, post.args);
    assert.deepEqual(simulation('b/roles-after', 'get_existing_roles', null).value, []);
    for (const [id, method, args] of [
      ['grant_freezer', 'grant_role', [accounts.admin, 'freezer', accounts.admin]],
      ['grant_clawback', 'grant_role', [accounts.alice, 'clawback', accounts.admin]],
      ['freeze', 'freeze', [accounts.alice, accounts.admin]],
      ['unfreeze', 'unfreeze', [accounts.alice, accounts.admin]],
      ['remove_clawback', 'revoke_role', [accounts.alice, 'clawback', accounts.admin]],
      ['remove_freezer', 'renounce_role', ['freezer', accounts.admin]],
    ]) {
      const r = row(stage, id);
      assert.equal(r.source, accounts.admin);
      assert.equal(r.calls[0].fn, method);
      assert.deepEqual(callArgs(r), args);
    }
  }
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
    assert(t.successful && t.ledger === r.ledger && t.source_account === r.source);
    assert.equal(t.envelope_xdr, load(r.readback).result.envelopeXdr);
    assert.equal(t.result_xdr, load(r.readback).result.resultXdr);
  }
  if (saveLive)
    save('recheck/summary.json', {
      time: new Date().toISOString(),
      rpc: summary,
      horizonUnique: found.size,
      checks,
      removals,
      metaChecks,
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
