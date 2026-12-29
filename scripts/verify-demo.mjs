// Keyless readback of the recorded scripted run. No transaction submission path.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const url = (file) => new URL('../docs/record/' + file, import.meta.url);
const read = (file) => JSON.parse(readFileSync(url(file)));
const text = (file) => readFileSync(url(file), 'utf8');
const horizon = 'https://horizon-testnet.stellar.org';
const rpc = 'https://soroban-testnet.stellar.org';
const network = 'Test SDF Network ; September 2015';
const run = read('run.json');
const { receipts, checks, accounts, contracts } = run;
const transcript = text('transcript.txt');

async function request(endpoint, method, params = {}) {
  for (let attempt = 0; ; attempt++) {
    const options = { signal: AbortSignal.timeout(15000), redirect: 'error' };
    if (method)
      Object.assign(options, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      });
    try {
      const response = await fetch(endpoint, options);
      if (!response.ok) throw Error('HTTP ' + response.status + ' ' + endpoint);
      const body = await response.json();
      if (body.error) throw Error(body.error.message);
      return method ? body.result : body;
    } catch (e) {
      if (attempt >= 2) throw e;
      await delay(800 * (attempt + 1));
    }
  }
}

console.log('Recorded run | read-only | checking Stellar Testnet');
for (const line of text('SHA256SUMS').trim().split('\n')) {
  const match = /^([a-f0-9]{64})  ([a-zA-Z0-9_./-]+)$/.exec(line);
  assert(match && !match[2].startsWith('/') && !match[2].includes('..'), 'Bad manifest entry');
  assert.equal(
    createHash('sha256')
      .update(readFileSync(url(match[2])))
      .digest('hex'),
    match[1],
    match[2],
  );
}
assert.equal(run.network, network);
assert.equal((await request(horizon + '/')).network_passphrase, network);
assert.equal((await request(rpc, 'getNetwork')).passphrase, network);
const steps = [
  'deploy',
  'register_alice',
  'register_agent',
  'register_bob',
  'register_charlie',
  'deposit',
  'merge',
  'set_mandate',
  'set_spender',
  'pay_b',
  'grant_freezer',
  'grant_clawback',
  'freeze',
  'force_revoke',
  'unfreeze',
  'remove_clawback',
  'remove_freezer',
];
assert.deepEqual(
  receipts.map((r) => r.step),
  steps,
);
assert.equal(new Set(receipts.map((r) => r.hash)).size, steps.length);
for (const [i, r] of receipts.entries()) {
  assert.match(r.hash, /^[a-f0-9]{64}$/);
  assert.equal(r.readback, 'rpc/' + r.hash + '.json');
  const raw = read(r.readback).result;
  assert.equal(raw.txHash, r.hash);
  assert.equal(raw.status, 'SUCCESS');
  assert.equal(raw.ledger, r.ledger);
  assert.equal(r.status, 'SUCCESS');
  assert.equal(r.signatures, 1);
  assert.equal(
    r.source,
    accounts[r.step.startsWith('register_') ? r.step.slice(9) : r.step === 'pay_b' ? 'agent' : 'alice'],
  );
  if (i > 0) {
    assert(r.ledger >= receipts[i - 1].ledger);
    assert.equal(r.calls[0].contract, contracts.token);
  }
  const link = horizon + '/transactions/' + r.hash;
  const h = await request(link);
  assert(h.successful && h.hash === r.hash && h.ledger === r.ledger);
  assert.equal(h.source_account, r.source);
  assert.equal(h.signatures.length, 1);
  assert.equal(h.envelope_xdr, raw.envelopeXdr);
  assert.equal(h.result_xdr, raw.resultXdr);
  assert(transcript.includes(link));
  console.log('HORIZON', r.step, r.ledger, link);
}
assert.equal(receipts[9].calls[0].fn, 'confidential_transfer_from');
assert.equal(receipts[13].calls[0].fn, 'force_revoke_spender');
assert.deepEqual(
  run.removed,
  ['Delegation', 'MandatePolicy'].map((k) => [k, accounts.alice, accounts.agent]),
);
for (const [name, check] of Object.entries(checks)) {
  assert.match(name, /^[a-z-]+$/);
  const sim = read('checks/' + name + '.json');
  const result = sim.response.result;
  assert.equal(sim.method, 'simulateTransaction');
  assert.equal(check.hash, null);
  assert.equal(result.latestLedger, check.ledger);
  if (check.code) {
    assert(result.error.includes('Error(Contract, #' + check.code + ')'));
    console.log(
      'ARCHIVED RPC SIMULATION',
      name,
      check.ledger,
      check.message,
      '#' + check.code,
      'no broadcast',
    );
  } else {
    assert(!result.error && result.results.length === 1);
    if (check.value === null) assert.equal(result.results[0].xdr, 'AAAAAQ==');
  }
}
assert.equal(checks['deny-c'].code, 3702);
assert.equal(checks['frozen-b'].code, 3601);
assert.equal(checks['retry-b'].code, 3504);
assert.equal(checks['after-revoke'].value, null);
assert(checks['after-revoke'].ledger >= receipts[13].ledger);
assert(checks['retry-b'].ledger >= receipts[14].ledger);
const before = read('checks/storage-before.json'),
  after = read('checks/storage-after.json');
assert.deepEqual(before.params, after.params);
assert.equal(before.response.result.entries.length, 1);
assert.deepEqual(after.response.result.entries, []);
console.log(
  'ARCHIVED READ get_mandate = None at',
  checks['after-revoke'].ledger,
  '| MandatePolicy entries: []',
);
const result = await request(rpc, 'simulateTransaction', { transaction: run.queries.demo.transaction });
if (result.error) throw Error(result.error.slice(0, 220));
assert.equal(result.results[0].xdr, 'AAAAAQ==', 'Live mandate is no longer None');
console.log('LIVE READ get_mandate = None at', result.latestLedger, contracts.token);
console.log('PASS', receipts.length, 'Horizon receipts match the archive. No transaction sent.');
