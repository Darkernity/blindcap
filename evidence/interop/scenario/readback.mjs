// Read-only Testnet check. --save is limited to the initial archival run.
import assert from 'node:assert/strict';
import {
  guard,
  raw,
  get,
  HORIZON,
  rows,
  load,
  save,
  exists,
  decode,
} from '../../../repo/scripts/net.mjs';

const archive = process.argv.includes('--save');
if (archive) assert(!exists('recheck/live.json'));
await guard(false);
const checks = [];
const records = rows();
assert.equal(records.length, 9);
for (const r of records) {
  const url = HORIZON + '/transactions/' + r.hash;
  const [rpc, horizon] = await Promise.all([raw('getTransaction', { hash: r.hash }), get(url)]);
  const original = load(r.readback).result;
  assert.equal(rpc.result.status, 'SUCCESS');
  assert.deepEqual(decode(rpc.result, r.hash), decode(original, r.hash));
  assert.equal(horizon.successful, true);
  assert.equal(horizon.hash, r.hash);
  assert.equal(horizon.source_account, r.source);
  assert.equal(horizon.ledger, r.ledger);
  for (const [rpcField, horizonField] of [
    ['envelopeXdr', 'envelope_xdr'],
    ['resultXdr', 'result_xdr'],
  ]) {
    assert.equal(original[rpcField], rpc.result[rpcField]);
    assert.equal(original[rpcField], horizon[horizonField]);
  }
  if (archive) {
    save('recheck/' + r.hash + '.json', rpc);
    save('horizon/' + r.hash + '.json', horizon);
  }
  checks.push({
    step: r.step,
    hash: r.hash,
    ledger: r.ledger,
    url,
    rpc: rpc.result.status,
    horizon: horizon.successful,
    envelopeAndResultMatch: true,
    createdAt: horizon.created_at,
  });
  console.log(r.step, r.hash, r.ledger, rpc.result.status, horizon.successful);
}
if (archive) save('recheck/live.json', { checkedAt: new Date().toISOString(), checks });
console.log('PASS', checks.length, 'fresh Testnet RPC + Horizon pairs');
