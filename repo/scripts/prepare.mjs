import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Operation } from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import {
  NET,
  HORIZON,
  home,
  cfg,
  cli,
  key,
  aliases,
  guard,
  classic,
  instance,
  save,
  exists,
  load,
  record,
  get,
  pause,
  VERIFIER,
  rows,
} from './net.mjs';
await guard();
const dir = '01-setup/';
const verifier = await instance(VERIFIER, dir + 'verifier');
assert(['0', '1', '2', '3', '4', '100'].every((i) => 'VerificationKey,' + i in verifier.storage));
fs.mkdirSync(cfg, { recursive: true, mode: 0o700 });
fs.writeFileSync(cfg + '/config.toml', '[settings]\ndotenv_parent_resolution = false\n');
fs.mkdirSync(home + '/secrets', { recursive: true, mode: 0o700 });
const aud = home + '/secrets/auditor.hex';
if (!fs.existsSync(aud))
  fs.writeFileSync(aud, sdk.randomScalar().toString(16).padStart(64, '0'), { mode: 0o600, flag: 'wx' });
const a = {};
for (const alias of aliases) {
  if (cli(['keys', 'address', alias]).status !== 0) {
    assert.equal(
      cli(['keys', 'generate', alias, '--as-secret']).status,
      0,
      'key generation failed for ' + alias,
    );
  }
  a[alias] = cli(['keys', 'address', alias]).stdout.trim();
  const k = key(alias),
    msg = Buffer.from('BlindCap signing check / ' + NET);
  assert.equal(k.publicKey(), a[alias]);
  assert(k.verify(msg, k.sign(msg)));
}
assert.equal(new Set(Object.values(a)).size, aliases.length);
if (exists('accounts.json')) assert.deepEqual(load('accounts.json'), a);
save('accounts.json', a);
save(dir + 'identity-check.json', {
  addresses: a,
  offlineSignatureVerified: aliases,
  network: NET,
  verifier: verifier.id,
  wasm: verifier.hash,
});
console.log('All local aliases verified', a);
const horizon = (alias) => get(HORIZON + '/accounts/' + a[alias], undefined, true);
if (!(await horizon('admin'))) {
  try {
    save(dir + 'friendbot.json', await get('https://friendbot.stellar.org/?addr=' + a.admin));
  } catch (e) {
    console.warn('Friendbot response unavailable. Checking account.', e.message);
  }
}
for (let i = 0; i < 20 && !(await horizon('admin')); i++) await pause(1500);
assert(await horizon('admin'), 'Testnet admin missing');
if (!rows().some((r) => r.step === 'friendbot')) {
  const fb = (await get(HORIZON + '/accounts/' + a.admin + '/transactions?order=asc&limit=1'))._embedded
    .records[0];
  assert(fb?.successful);
  await record('setup', 'friendbot', fb.hash);
}
const ops = [];
for (const alias of aliases.slice(1))
  if (!(await horizon(alias)))
    ops.push(Operation.createAccount({ destination: a[alias], startingBalance: '100' }));
if (ops.length) await classic('setup', 'create_accounts', 'admin', ops);
for (const alias of aliases) {
  let acct;
  for (let i = 0; i < 15 && !acct; i++) {
    acct = await horizon(alias);
    if (!acct) await pause(1200);
  }
  assert(acct?.signers.some((s) => s.key === a[alias] && s.weight > 0));
  const bal = acct.balances.find((b) => b.asset_type === 'native').balance;
  assert(Number(bal) > 1);
  console.log(alias, bal);
  if (!exists(dir + alias + '.json')) save(dir + alias + '.json', acct);
}
