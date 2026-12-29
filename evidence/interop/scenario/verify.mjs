// Read-only offline checks of the archived Testnet run. No credentials required.
// Use --save once to write the human-readable trace. Amounts are not decrypted here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  Address,
  StrKey,
  Keypair,
  TransactionBuilder,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';
import { NET, VERIFIER, decode, load, rows, save, sha } from '../../../repo/scripts/net.mjs';

const a = load('accounts.json'),
  c = load('contracts.json'),
  s = load('settlement.json');
const { id } = s,
  pair = [a.alice, id],
  config = [c.token, a.alice, a.agent];
const tokenCode = 'f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8';
assert.equal(load('network.json').rpc.result.passphrase, NET);
assert.equal(load('network.json').horizon.network_passphrase, NET);
assert.equal(c.token, 'CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56');
assert.equal(c.verifier, VERIFIER);
assert.notEqual(id, c.token);
assert.deepEqual([s.token, s.owner, s.operator], config);
const native = (v) => scValToNative(v);
const address = (v) => Address.fromScAddress(v).toString();
const data = (b) => xdr.LedgerEntryData.fromXDR(b, 'base64');
const instance = (name, who, hash) => {
  const j = load('02-deploy/' + name + '.json');
  const cd = data(j.response.result.entries[0].xdr).contractData();
  assert.equal(address(cd.contract()), who);
  const inst = cd.val().instance();
  assert.equal(inst.executable().wasmHash().toString('hex'), hash);
  return Object.fromEntries(inst.storage().map((e) => [native(e.key()), native(e.val())]));
};
const token = instance('blindcap-pre', c.token, tokenCode);
assert.deepEqual(token, instance('blindcap-post', c.token, tokenCode));
assert.deepEqual(token.Config, { policy: c.allowlist, sac_passthrough: true });
assert.equal(token.Verifier, c.verifier);
assert.deepEqual(instance('settlement-instance', id, s.sha256).config, config);
const wasm = fs.readFileSync(new URL('../local/blindcap_settlement.wasm', import.meta.url));
assert.equal(sha(wasm), s.sha256);
assert.equal(wasm.length, s.wasmBytes);
assert(
  data(load('02-deploy/settlement-code.json').response.result.entries[0].xdr)
    .contractCode()
    .code()
    .equals(wasm),
);
for (const [path, hash] of Object.entries(s.source)) {
  assert.equal(sha(fs.readFileSync(new URL('../../../' + path, import.meta.url))), hash);
}
const expected = [
  ['upload', a.admin],
  ['settlement', a.admin],
  ['allow', a.admin, c.allowlist],
  ['enroll', a.agent, id],
  ['set_mandate', a.alice, c.token],
  ['set_spender', a.alice, c.token],
  ['pay', a.agent, id],
  ['revoke_spender', a.alice, c.token],
  ['disallow', a.admin, c.allowlist],
];
const txs = rows(),
  byStep = {},
  traces = [];
assert.equal(txs.length, expected.length);
assert.equal(new Set(txs.map((t) => t.hash)).size, txs.length);
function unwrap(env, recipient, fn, source) {
  assert.equal(env.source, source);
  assert.equal(env.operations.length, 1);
  const call = env.operations[0].func.invokeContract();
  assert.equal(address(call.contractAddress()), recipient);
  assert.equal(call.functionName().toString(), fn);
  return call.args().map(native);
}
function emitted(op, contract, topics) {
  const events = op.events();
  assert.equal(events.length, 1);
  assert.equal(StrKey.encodeContract(events[0].contractId()), contract);
  assert.deepEqual(events[0].body().value().topics().map(native), topics);
  return topics;
}

// Follow the fixed deployment's comparison of v4 metadata. Preserve event order,
// multiplicity, and every change, ignoring operation-change order and the time metric.
const metadata = [];
function normalize(encoded) {
  const m = xdr.TransactionMeta.fromXDR(encoded, 'base64');
  assert.equal(m.switch(), 4);
  const changes = m
    .value()
    .operations()
    .map((o) => o.changes().map((ch) => sha(ch.toXDR())));
  for (const op of m.value().operations())
    op.changes().sort((l, r) => Buffer.compare(l.toXDR(), r.toXDR()));
  const nanos = [];
  for (const d of m.value().diagnosticEvents()) {
    const b = d.event().body().value(),
      t = b.topics();
    if (
      t.length === 2 &&
      t.every((x) => x.switch().name === 'scvSymbol') &&
      native(t[0]) === 'core_metrics' &&
      native(t[1]) === 'invoke_time_nsecs'
    ) {
      nanos.push(String(native(b.data())));
      b.data(xdr.ScVal.scvVoid());
    }
  }
  return { sha256: sha(m.toXDR()), nanos, order: sha(JSON.stringify(changes)) };
}
for (const [i, row] of txs.entries()) {
  const [step, source, contract] = expected[i];
  assert.equal(step, row.step);
  assert.equal(row.source, source);
  assert(row.ledger > (txs[i - 1]?.ledger ?? 0));
  const result = load(row.readback).result;
  const rpc = load('recheck/' + row.hash + '.json').result;
  const h = load('horizon/' + row.hash + '.json');
  assert.equal(result.status, 'SUCCESS');
  assert.equal(result.ledger, row.ledger);
  assert.equal(h.hash, row.hash);
  assert(h.successful === true && h.ledger === row.ledger && h.source_account === source);
  assert.deepEqual(decode(result, row.hash), decode(rpc, row.hash));
  for (const [k, v] of [
    ['envelopeXdr', 'envelope_xdr'],
    ['resultXdr', 'result_xdr'],
  ]) {
    assert.equal(result[k], rpc[k]);
    assert.equal(result[k], h[v]);
  }
  const left = normalize(result.resultMetaXdr),
    right = normalize(rpc.resultMetaXdr);
  assert.equal(left.sha256, right.sha256);
  metadata.push({
    step,
    rawMatch: result.resultMetaXdr === rpc.resultMetaXdr,
    canonicalSha256: left.sha256,
    changeOrderDiffers: left.order !== right.order,
    nanoseconds: [left.nanos, right.nanos],
  });
  const env = TransactionBuilder.fromXDR(result.envelopeXdr, NET);
  assert.equal(env.source, source);
  assert.equal(env.signatures.length, 1);
  assert(Keypair.fromPublicKey(source).verify(env.hash(), env.signatures[0].signature()));
  assert.equal(env.operations.length, 1);
  const op = env.operations[0];
  assert(
    op.auth.every((auth) => auth.credentials().switch().name === 'sorobanCredentialsSourceAccount'),
  );
  const meta = xdr.TransactionMeta.fromXDR(result.resultMetaXdr, 'base64').value();
  const opMeta = meta.operations()[0];
  if (step === 'upload') assert(op.func.wasm().equals(wasm) && row.hash === s.upload);
  if (step === 'settlement') {
    const deploy = op.func.createContractV2();
    assert.equal(row.hash, s.deploy);
    assert.equal(deploy.executable().wasmHash().toString('hex'), s.sha256);
    assert.deepEqual(deploy.constructorArgs().map(native), config);
    assert.equal(native(meta.sorobanMeta().returnValue()), id);
  }
  const args = contract ? unwrap(env, contract, step, source) : [];
  byStep[step] = { ...row, meta, opMeta, args };
  console.log('PASS', step, row.hash, row.ledger, 'envelope, signature, RPC, Horizon');
}
const {
  allow,
  disallow,
  enroll,
  set_mandate: listed,
  set_spender: granted,
  pay,
  revoke_spender: revoked,
} = byStep;
assert.deepEqual(allow.args, [id, a.admin]);
assert.deepEqual(disallow.args, allow.args);
emitted(allow.opMeta, c.allowlist, ['user_allowed', id]);
emitted(disallow.opMeta, c.allowlist, ['user_disallowed', id]);
emitted(enroll.opMeta, c.token, ['register', id]);
assert.deepEqual(listed.args, [...pair, [a.bob]]);
assert.deepEqual(granted.args.slice(0, 2), pair);
emitted(granted.opMeta, c.token, ['set_spender', ...pair]);
assert.deepEqual(revoked.args, pair);
emitted(revoked.opMeta, c.token, ['revoke_spender', ...pair]);
const topics = emitted(pay.opMeta, c.token, ['spender_transfer', id, a.alice, a.bob]);
const changes = (op, kind) =>
  op
    .changes()
    .filter((ch) => ch.switch().name === kind)
    .map((ch) => (kind === 'ledgerEntryRemoved' ? ch.value() : ch.value().data()))
    .filter((entry) => entry.switch().name === 'contractData')
    .map((entry) => entry.contractData())
    .filter((cd) => address(cd.contract()) === c.token)
    .map((cd) => native(cd.key()))
    .sort((x, y) => x[0].localeCompare(y[0]));
const updated = changes(pay.opMeta, 'ledgerEntryUpdated'),
  removed = changes(revoked.opMeta, 'ledgerEntryRemoved');
assert.deepEqual(updated, [
  ['Account', a.bob],
  ['Delegation', ...pair],
]);
assert.deepEqual(removed, [
  ['Delegation', ...pair],
  ['MandatePolicy', ...pair],
]);
assert.deepEqual(changes(listed.opMeta, 'ledgerEntryCreated'), [['MandatePolicy', ...pair]]);
assert.deepEqual(changes(granted.opMeta, 'ledgerEntryCreated'), [['Delegation', ...pair]]);

function trace(label, events, args, to, ledger, hash, code = null) {
  const calls = [],
    errors = [],
    returns = [];
  for (const d of events) {
    const e = d.event(),
      body = e.body().value();
    const owner = e.contractId() ? StrKey.encodeContract(e.contractId()) : null;
    const [topic, x, y] = body.topics();
    if (!topic || topic.switch().name !== 'scvSymbol') continue;
    if (native(topic) === 'fn_call') {
      const value = native(body.data());
      calls.push({
        caller: owner,
        contract: StrKey.encodeContract(x.bytes()),
        method: native(y),
        args: Array.isArray(value) ? value : [value],
      });
    } else if (native(topic) === 'error' && x?.switch().name === 'scvError') {
      errors.push({ contract: owner, code: x.error().value() });
    } else if (native(topic) === 'fn_return' && body.data().switch().name === 'scvBool') {
      returns.push({ contract: owner, method: native(x), value: native(body.data()) });
    }
  }
  assert.equal(args[0], to);
  assert.deepEqual(calls[0], { caller: null, contract: id, method: 'pay', args });
  assert.deepEqual(calls[1], {
    caller: id,
    contract: c.token,
    method: 'confidential_transfer_from',
    args: [id, a.alice, to, args[1]],
  });
  const gates = calls.slice(2, 7);
  assert.deepEqual(
    gates.map((r) => [r.caller, r.contract, r.method, r.args]),
    [
      [c.token, c.allowlist, 'is_authorized', [a.alice, c.token]],
      [c.token, c.underlying, 'authorized', [a.alice]],
      [c.token, c.allowlist, 'is_authorized', [to, c.token]],
      [c.token, c.underlying, 'authorized', [to]],
      [c.token, c.allowlist, 'is_authorized', [id, c.token]],
    ],
  );
  assert.deepEqual(
    returns.slice(0, 5),
    gates.map((g) => ({ contract: g.contract, method: g.method, value: true })),
  );
  const reachedVerifier = calls.some(
    (call) => call.contract === c.verifier && call.method === 'verify_proof',
  );
  assert.equal(reachedVerifier, code === null);
  if (code === null) {
    assert(
      returns.some(
        (v) => v.contract === c.verifier && v.method === 'verify_proof' && v.value === true,
      ),
    );
    assert.deepEqual(errors, []);
  } else assert.deepEqual(errors[0], { contract: c.token, code });
  const payloadSha256 = sha(args[1]);
  assert.equal(load('proofs/' + label + '.json').payloadSha256, payloadSha256);
  traces.push({
    label,
    layer: hash ? 'Testnet transaction' : 'unsigned simulateTransaction',
    hash,
    ledger,
    source: a.agent,
    outer: { contract: id, method: 'pay', to },
    inner: {
      caller: id,
      contract: c.token,
      method: 'confidential_transfer_from',
      spender: id,
      owner: a.alice,
      to,
    },
    payloadSha256,
    gates: gates.map((g, i) => ({ ...g, returned: returns[i].value })),
    reachedVerifier,
    code,
    firstError: errors[0] ?? null,
  });
}
trace('pay', pay.meta.diagnosticEvents(), pay.args, a.bob, pay.ledger, pay.hash);
const sim = (path, contract, method, src) => {
  const s = load(path + '.json');
  assert.equal(s.method, 'simulateTransaction');
  const env = TransactionBuilder.fromXDR(s.params.transaction, NET);
  assert.equal(env.signatures.length, 0);
  return { args: unwrap(env, contract, method, src), r: s.response.result };
};
for (const [label, to, code] of [
  ['control-b', a.bob, null],
  ['denied-c', a.charlie, 3702],
]) {
  const { r, args } = sim('simulations/' + label, id, 'pay', a.agent);
  assert(
    pay.ledger <= r.latestLedger &&
      r.latestLedger < revoked.ledger &&
      r.latestLedger <= granted.args[2],
  );
  if (code) assert.match(r.error, /Error\(Contract, #3702\)/);
  else assert(!r.error && r.results.length === 1);
  trace(
    label,
    r.events.map((v) => xdr.DiagnosticEvent.fromXDR(v, 'base64')),
    args,
    to,
    r.latestLedger,
    null,
    code,
  );
}
const returnValue = (r) => {
  assert(!r.error && r.results.length === 1);
  return native(xdr.ScVal.fromXDR(r.results[0].xdr, 'base64')) ?? null;
};
const ids = { ...a, settlement: id },
  checkpoints = {};
for (const [stage, hasList, hasGrant] of [
  ['before', false, false],
  ['listed', true, false],
  ['granted', true, true],
  ['paid', true, true],
  ['after-denial', true, true],
  ['revoked', false, false],
]) {
  const base = 'reads/' + stage + '/';
  const { requests, params, response } = load(base + 'entries.json');
  assert.deepEqual(Object.values(requests), params.keys);
  const { ledger, state } = load(base + 'state.json');
  assert.equal(ledger, response.result.latestLedger);
  const { r, args } = sim(base + 'mandate', c.token, 'get_mandate', a.alice);
  assert.deepEqual(args, pair);
  const expectedList = hasList ? [a.bob] : null;
  assert.deepEqual(returnValue(r), expectedList);
  const values = {},
    fingerprints = {};
  assert.deepEqual(Object.keys(requests).sort(), [
    'agent',
    'alice',
    'bob',
    'charlie',
    'delegation',
    'mandate',
    'settlement',
  ]);
  for (const [role, encoded] of Object.entries(requests)) {
    const k = xdr.LedgerKey.fromXDR(encoded, 'base64').contractData();
    assert.equal(address(k.contract()), c.token);
    assert.equal(k.durability().name, 'persistent');
    assert.deepEqual(
      native(k.key()),
      role === 'mandate'
        ? ['MandatePolicy', ...pair]
        : role === 'delegation'
          ? ['Delegation', ...pair]
          : ['Account', ids[role]],
    );
    const item = response.result.entries.find((v) => v.key === encoded);
    if (!item) {
      assert((role === 'delegation' && !hasGrant) || (role === 'mandate' && !hasList));
      values[role] = null;
      fingerprints[role] = null;
      continue;
    }
    const cd = data(item.xdr).contractData();
    assert.equal(address(cd.contract()), c.token);
    assert.deepEqual(native(cd.key()), native(k.key()));
    values[role] = native(cd.val());
    fingerprints[role] = sha(cd.val().toXDR());
  }
  assert.deepEqual(values.mandate, expectedList);
  assert.equal(Boolean(values.delegation), hasGrant);
  if (hasGrant) assert.equal(values.delegation.live_until_ledger, granted.args[2]);
  assert.deepEqual(fingerprints, state.fingerprints);
  assert.equal(state.active, hasGrant);
  assert.deepEqual(state.mandate, expectedList);
  checkpoints[stage] = { ledger, mandate: expectedList, active: hasGrant, fingerprints };
}
const at = (name) => checkpoints[name].ledger;
assert(
  at('before') < listed.ledger && listed.ledger <= at('listed') && at('listed') < granted.ledger,
);
assert(granted.ledger <= at('granted') && at('granted') < pay.ledger && pay.ledger <= at('paid'));
assert(
  at('paid') <= traces[1].ledger &&
    traces[1].ledger <= traces[2].ledger &&
    traces[2].ledger <= at('after-denial'),
);
assert(at('after-denial') < revoked.ledger && revoked.ledger <= at('revoked'));
assert.deepEqual(checkpoints.paid.fingerprints, checkpoints['after-denial'].fingerprints);
const changed = Object.keys(checkpoints.paid.fingerprints).filter(
  (k) => checkpoints.paid.fingerprints[k] !== checkpoints.granted.fingerprints[k],
);
assert.deepEqual(changed.sort(), ['bob', 'delegation']);
for (const [stage, expected] of [
  ['enrollment/before-allow', false],
  ['enrollment/admitted', true],
  ['cleanup/settlement-policy', false],
]) {
  const { args, r } = sim('reads/' + stage, c.allowlist, 'is_authorized', a.admin);
  assert.deepEqual(args, [id, c.token]);
  assert.equal(returnValue(r), expected);
}
const report = {
  network: NET,
  metadata,
  transactions: txs.length,
  token: c.token,
  settlement: id,
  topics,
  updated,
  removed,
  traces,
  checkpoints,
  changedOnPay: changed,
  unchangedAcrossSimulations: true,
};
if (process.argv.includes('--save')) save('recheck/summary.json', report);
else assert.deepEqual(load('recheck/summary.json'), report);
console.log('PASS', txs.length, 'submitted transactions. Token event', topics.join(' '));
console.log(
  'PASS unsigned B control, C #3702, seven unchanged storage values, both keys removed on revoke',
);
