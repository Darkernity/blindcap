// One-shot deployment for the recorded Stellar Testnet exercise only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { xdr } from '@stellar/stellar-sdk';
import {
  connect, cli, RPC, NET, save, exists, sha, out, record, rows, instance, raw,
} from '../../../repo/scripts/net.mjs';

const { a, c, binding } = await connect();
assert.equal(c.token, 'CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56');
const target = await instance(c.token, '02-deploy/blindcap-pre');
assert.equal(target.hash, 'f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8');
assert.equal(target.hash, binding.code);
assert.deepEqual(target.storage.Config, binding.config);
assert.equal(target.storage.Verifier, c.verifier);
assert.equal(target.storage.Auditor, c.auditor);
assert.equal(target.storage.UnderlyingAsset, c.underlying);
assert(!rows().length && !exists('02-deploy/cli.log') && !exists('settlement.json'));
const config = [c.token, a.alice, a.agent];
const file = path.join(out, 'local/blindcap_settlement.wasm');
const wasm = fs.readFileSync(file);
const src = 'repo/examples/blindcap-settlement/';
const inputs = Object.fromEntries(['src/lib.rs','Cargo.toml','Cargo.lock'].map(name => [
  src + name, sha(fs.readFileSync(new URL('../../../' + src + name, import.meta.url)))
]));
const result = cli(['contract', 'deploy', '--wasm', file, '--optimize=false',
  '--source-account', 'admin', '--rpc-url', RPC, '--network-passphrase', NET,
  '--', '--token', c.token, '--owner', a.alice, '--operator', a.agent]);
const log = (result.stdout + '\n' + result.stderr).replaceAll(out, '<EVIDENCE>');
save('02-deploy/cli.log', log + '\nexit=' + result.status + '\n');
const hashes = [...new Set(Array.from(log.matchAll(/(?:Signing transaction:\s*|\/tx\/|transaction hash:\s*)([a-f0-9]{64})/gi), m=>m[1]))];
assert.equal(result.status, 0, 'Check cli.log and reconcile before retrying');
assert.equal(hashes.length, 2);
const id = result.stdout.trim();
assert.match(id, /^C[A-Z2-7]{55}$/);
assert.notEqual(id, c.token);
const upload = await record('deploy','upload',hashes[0]);
const deploy = await record('deploy','settlement',hashes[1]);
assert.equal(upload.source, a.admin);
assert.equal(deploy.source, a.admin);
const m = await instance(id, '02-deploy/settlement-instance');
assert.equal(m.hash, sha(wasm));
assert.deepEqual(m.storage.config, config);
const key = xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({hash:Buffer.from(m.hash, 'hex')}));
const params = {keys:[key.toXDR('base64')]};
const response = await raw('getLedgerEntries', params);
save('02-deploy/settlement-code.json', {params, response});
const [ent] = response.result.entries;
assert.equal(ent.key,params.keys[0]);
const code = xdr.LedgerEntryData.fromXDR(ent.xdr, 'base64').contractCode();
assert(code.code().equals(wasm));
save('settlement.json', {id, token:c.token, owner:a.alice, operator:a.agent,
  upload:upload.hash, deploy:deploy.hash, ledger:deploy.ledger, source:inputs,
  wasmBytes:wasm.length, sha256:m.hash, codeLedger:response.result.latestLedger});
console.log('Settlement instance, constructor and remote Wasm verified', id, m.hash);
