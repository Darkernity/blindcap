import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { Asset, scValToNative, xdr } from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import {
  RPC,
  NET,
  HORIZON,
  VERIFIER,
  save,
  load,
  exists,
  guard,
  cli,
  record,
  rows,
  instance,
  sha,
  key,
  hex,
  auditorSecret,
  clientFor,
  raw,
  get,
  pause,
} from './net.mjs';
await guard();
const a = load('accounts.json'),
  folder = '02-deploy/',
  wasm = path.resolve(process.env.RESCUE_WASM);
const c = exists('contracts.json') ? load('contracts.json') : { verifier: VERIFIER };
assert.equal(c.verifier, VERIFIER);
assert.equal(key('admin').publicKey(), a.admin);
assert(!exists('pending.json'), 'Resolve the pending hash first');
const flags = ['--source-account', 'admin', '--rpc-url', RPC, '--network-passphrase', NET];
const files = {
  auditor: 'confidential_auditor_example',
  allowlist: 'confidential_allowlist_policy_example',
  token: 'blindcap_token',
};
function file(role) {
  return path.join(wasm, files[role] + '.wasm');
}
async function command(name, args) {
  const start = new Date().toISOString();
  const res = cli(args);
  const output = (res.stdout + '\n' + res.stderr).replaceAll(wasm, '<WASM_DIR>');
  save(folder + name + '.log', start + '\n' + output + '\nexit=' + res.status + '\n');
  const hashes = new Set(
    Array.from(
      output.matchAll(/(?:Signing transaction:\s*|\/tx\/|transaction hash:\s*)([a-f0-9]{64})/gi),
      (m) => m[1],
    ),
  );
  if (!hashes.size || res.status !== 0) {
    await pause(2500);
    const history = await get(
      HORIZON + '/accounts/' + a.admin + '/transactions?order=asc&limit=100&include_failed=true',
    );
    for (const t of history._embedded.records)
      if (!rows().some((r) => r.hash === t.hash)) hashes.add(t.hash);
  }
  for (const hash of hashes) {
    const step = hashes.size > 1 && hash === [...hashes][0] ? 'upload_' + name : name;
    await record('deploy', step, hash);
  }
  if (res.status !== 0 || !hashes.size) throw Error('Check ' + folder + name + '.log before continuing');
  return res.stdout.trim();
}
async function deploy(name, params) {
  if (!c[name]) {
    const args =
      name === 'underlying'
        ? ['contract', 'asset', 'deploy', '--asset', 'CONF:' + a.issuer, ...flags]
        : [
            'contract',
            'deploy',
            '--wasm',
            file(name),
            '--optimize=false',
            ...flags,
            '--',
            '--admin',
            a.admin,
            ...params,
          ];
    const id = await command(name, args);
    assert.match(id, /^C[A-Z2-7]{55}$/);
    c[name] = id;
    save('contracts.json', c);
  }
  const m = await instance(c[name], folder + name + '-instance');
  if (name === 'underlying') assert.equal(c[name], new Asset('CONF', a.issuer).contractId(NET));
  else {
    assert.equal(m.hash, sha(fs.readFileSync(file(name))));
    assert.equal(m.storage.Admin, a.admin);
  }
  console.log(name, c[name], m.hash || 'SAC');
  return m;
}
await deploy('underlying');
await deploy('allowlist', ['--manager', a.admin]);
await deploy('auditor', ['--manager', a.admin]);
const expected = hex(sdk.auditorPublicKey(auditorSecret()));
if (!rows().some((r) => r.step === 'register_key')) {
  await command('register_key', [
    'contract',
    'invoke',
    '--id',
    c.auditor,
    ...flags,
    '--',
    'register_key',
    '--auditor-id',
    '0',
    '--point',
    expected,
    '--operator',
    a.admin,
  ]);
}
assert.equal(hex(await clientFor(c).auditorKey(0)), expected, 'Auditor mismatch');
const local = fs.readFileSync(file('token'));
const original = 'fd4a4191278425cfb91e69cb985d4f9a938b71832efa282d88bb4a8645ab87ad';
assert.notEqual(sha(local), original);
const compliance = { policy: c.allowlist, sac_passthrough: true };
const m = await deploy('token', [
  '--underlying-asset',
  c.underlying,
  '--verifier',
  VERIFIER,
  '--auditor',
  c.auditor,
  '--compliance',
  JSON.stringify(compliance),
]);
assert.equal(m.storage.Verifier, VERIFIER);
assert.deepEqual(m.storage.Config, compliance);
assert.equal(m.storage.Auditor, c.auditor);
assert.equal(m.storage.UnderlyingAsset, c.underlying);
assert.equal(clientFor(c).cfg.contracts.token, c.token);
const deployTx = rows().find((r) => r.step === 'token');
const eventParams = {
  startLedger: deployTx.ledger,
  filters: [{ type: 'contract', contractIds: [c.token] }],
};
const events = await raw('getEvents', eventParams);
save(folder + 'constructor-events.json', { params: eventParams, response: events });
const native = (v) => scValToNative(xdr.ScVal.fromXDR(v, 'base64'));
const decoded = events.result.events
  .filter((e) => e.txHash === deployTx.hash && e.contractId === c.token)
  .map((e) => ({ topic: e.topic.map(native), value: native(e.value) }));
const v = decoded.find((e) => e.topic[0] === 'verifier_set');
assert(
  v && [v.value, ...v.topic, ...Object.values(v.value ?? {})].includes(VERIFIER),
  'verifier_set missing',
);
const binding = {
  token: c.token,
  tx: deployTx.hash,
  ledger: deployTx.ledger,
  bytes: local.length,
  local: sha(local),
  original,
  code: m.hash,
  sdkTarget: clientFor(c).cfg.contracts.token,
  verifier: m.storage.Verifier,
  auditor: m.storage.Auditor,
  underlying: m.storage.UnderlyingAsset,
  config: m.storage.Config,
  events: decoded,
};
save(folder + 'binding.json', binding);
console.log('Deployment checks PASS', binding);
