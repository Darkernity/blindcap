// Shared Testnet-only IO. Never accept a secret as an argument or print key-tool output.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  rpc,
  xdr,
  scValToNative,
} from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';

process.umask(0o077);
export const RPC = 'https://soroban-testnet.stellar.org';
export const HORIZON = 'https://horizon-testnet.stellar.org';
export const NET = Networks.TESTNET;
export const VERIFIER = 'CB7GXCLNPOGD7QYZPRRM6U6WBA4MQNF3MET57YH5DVNGXZAAY7EN6FO5';
export const home = path.resolve(process.env.RESCUE_HOME);
export const out = path.resolve(process.env.RESCUE_OUT);
export const cfg = path.join(home, 'stellar');
export const addr = (a) => new Address(a).toScVal();
export const sha = (b) => createHash('sha256').update(b).digest('hex');
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
export const hex = (p) => Buffer.from(sdk.pointToBytes(p)).toString('hex');
export const aliases = ['admin', 'issuer', 'alice', 'agent', 'bob', 'charlie'];
export const stringify = (obj) =>
  JSON.stringify(obj, (_, v) => (typeof v === 'bigint' ? String(v) : v), 2);
export function save(name, obj) {
  const file = path.join(out, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const data = typeof obj === 'string' ? obj : stringify(obj) + '\n';
  assert(!/\bS[A-Z2-7]{55}\b/.test(data), 'Refusing to publish a secret');
  fs.writeFileSync(file + '.tmp', data, { mode: 0o600 });
  fs.renameSync(file + '.tmp', file);
}
export const load = (name) => JSON.parse(fs.readFileSync(path.join(out, name)));
export const exists = (name) => fs.existsSync(path.join(out, name));
export async function get(url, body, missing = false) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, {
        method: body ? 'POST' : 'GET',
        signal: AbortSignal.timeout(25000),
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (missing && r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j.error) throw new Error('RPC ' + JSON.stringify(j.error));
      return j;
    } catch (e) {
      if (i >= 3 || url.includes('friendbot') || body?.method === 'sendTransaction') throw e;
      await pause(900 * (1 + i));
    }
  }
}
export const raw = (method, params = {}) => get(RPC, { jsonrpc: '2.0', id: 1, method, params });
export async function guard(archive = true) {
  const [n, h] = await Promise.all([raw('getNetwork'), get(HORIZON + '/')]);
  assert.equal(n.result.passphrase, NET);
  assert.equal(n.result.friendbotUrl, 'https://friendbot.stellar.org/');
  assert.equal(h.network_passphrase, NET);
  if (archive && !exists('network.json')) save('network.json', { rpc: n, horizon: h });
}
export function cli(args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('STELLAR_')));
  return spawnSync('stellar', ['--config-dir', cfg, '--no-cache', ...args], {
    encoding: 'utf8',
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}
export function key(alias) {
  assert(aliases.includes(alias));
  const res = cli(['keys', 'secret', alias]);
  if (res.status !== 0) throw new Error('Local identity unavailable: ' + alias);
  return Keypair.fromSecret(res.stdout.trim());
}
export function keys(alias, token) {
  const kp = key(alias),
    a = kp.publicKey();
  const d = sdk.deriveSk(kp.sign(Buffer.from(sdk.skSigningPayload(token, a))), token, a);
  return sdk.deriveKeys(d.sk, d.addrF);
}
export function auditorSecret() {
  return BigInt('0x' + fs.readFileSync(path.join(home, 'secrets/auditor.hex'), 'utf8').trim());
}
export function clientFor(contracts) {
  return new sdk.ChainClient({ rpcUrl: RPC, networkPassphrase: NET, contracts });
}
export function decode(tx, hash) {
  assert.equal(tx.txHash, hash);
  assert(tx.ledger > 0);
  const envelope = TransactionBuilder.fromXDR(tx.envelopeXdr, NET);
  assert.equal(envelope.hash().toString('hex'), hash);
  const inner = envelope.innerTransaction ?? envelope;
  const calls = inner.operations.map((o) => {
    if (!o.func) return { fn: o.type };
    if (o.func.switch().name !== 'hostFunctionTypeInvokeContract') return { fn: o.func.switch().name };
    const i = o.func.invokeContract();
    return {
      fn: i.functionName().toString(),
      contract: Address.fromScAddress(i.contractAddress()).toString(),
    };
  });
  return {
    hash,
    ledger: tx.ledger,
    status: tx.status,
    source: inner.source,
    signatures: inner.signatures.length,
    calls,
  };
}
export function rows() {
  return exists('receipts.json') ? load('receipts.json') : [];
}
export function writeRows(all) {
  save('receipts.json', all);
  const columns = [
    'stage',
    'step',
    'hash',
    'ledger',
    'status',
    'source',
    'signatures',
    'operations',
    'readback',
  ];
  save(
    'tx-hashes.tsv',
    [
      columns.join('\t'),
      ...all.map((r) =>
        [
          r.stage,
          r.step,
          r.hash,
          r.ledger,
          r.status,
          r.source,
          r.signatures,
          r.calls.map((c) => c.fn).join(','),
          r.readback,
        ].join('\t'),
      ),
    ].join('\n') + '\n',
  );
}
export async function record(stage, step, hash) {
  assert.match(hash, /^[0-9a-f]{64}$/);
  const file = 'rpc/' + hash + '.json';
  const prev = rows().find((r) => r.hash === hash);
  if (prev) {
    assert.equal(prev.status, 'SUCCESS');
    return prev;
  }
  save('pending.json', { stage, step, hash, status: 'UNKNOWN' });
  for (let i = 0; i < 40; i++) {
    const j = await raw('getTransaction', { hash });
    if (!['SUCCESS', 'FAILED'].includes(j.result.status)) {
      await pause(1800);
      continue;
    }
    save(file, j);
    const rec = { stage, step, ...decode(j.result, hash), readback: file };
    writeRows([...rows(), rec]);
    fs.unlinkSync(path.join(out, 'pending.json'));
    console.log(stage, step, rec.calls.map((c) => c.fn).join(','), rec.status, rec.ledger, hash);
    assert.equal(rec.status, 'SUCCESS');
    return rec;
  }
  throw Error('UNKNOWN: reconcile pending.json before continuing');
}
export async function submit(stage, step, tx, alias) {
  const kp = key(alias);
  assert.equal(tx.source, kp.publicKey());
  assert.equal(tx.networkPassphrase, NET);
  tx.sign(kp);
  const hash = tx.hash().toString('hex');
  save('pending.json', { stage, step, hash, status: 'UNKNOWN' });
  let result;
  try {
    result = (await raw('sendTransaction', { transaction: tx.toXDR() })).result;
  } catch {
    console.warn('Submission uncertain, reconciling', hash);
  }
  if (result) {
    save('send/' + hash + '.json', result);
    assert.equal(result.hash, hash);
    if (!['PENDING', 'DUPLICATE'].includes(result.status))
      throw Error('sendTransaction ' + result.status + ' ' + hash);
  }
  return record(stage, step, hash);
}
export async function classic(stage, step, alias, ops) {
  const s = await new rpc.Server(RPC).getAccount(key(alias).publicKey());
  const b = new TransactionBuilder(s, { fee: '1000', networkPassphrase: NET });
  for (const op of ops) b.addOperation(op);
  return submit(stage, step, b.setTimeout(180).build(), alias);
}
export async function instance(id, label) {
  const lk = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(id).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent(),
    }),
  );
  const params = { keys: [lk.toXDR('base64')] },
    r = await raw('getLedgerEntries', params);
  save(label + '.json', { id, params, response: r });
  const ent = r.result.entries[0];
  assert(ent && ent.key === params.keys[0] && ent.liveUntilLedgerSeq >= r.result.latestLedger);
  const cd = xdr.LedgerEntryData.fromXDR(ent.xdr, 'base64').contractData();
  const inst = cd.val().instance(),
    storage = {};
  for (const item of inst.storage() ?? [])
    storage[String(scValToNative(item.key()))] = scValToNative(item.val());
  const exe = inst.executable();
  return {
    id,
    hash: exe.switch().name === 'contractExecutableWasm' ? exe.wasmHash().toString('hex') : null,
    storage,
    ledger: r.result.latestLedger,
  };
}

// Serialize only public call arguments. Expected rejections have no signing path.
export async function simulate(label, source, id, method, args, expectedCode = null) {
  const account = await new rpc.Server(RPC).getAccount(source);
  const tx = new TransactionBuilder(account, { fee: '1000', networkPassphrase: NET })
    .addOperation(new Contract(id).call(method, ...args))
    .setTimeout(180)
    .build();
  const params = { transaction: tx.toXDR() };
  const reply = await raw('simulateTransaction', params);
  save(label + '.json', { method: 'simulateTransaction', params, response: reply });
  const sim = reply.result;
  const code = sim.error ? sdk.parseContractErrorCode(sim.error) : null;
  assert(sim.latestLedger > 0);
  if (expectedCode !== null) {
    assert(
      sim.error && code === expectedCode,
      method + ' expected #' + expectedCode + ', got ' + (sim.error?.slice(0, 220) ?? 'SUCCESS'),
    );
    console.log(label, 'rpc-simulate', '#' + code, 'ledger', sim.latestLedger);
    return {
      layer: 'rpc-simulate',
      method,
      code,
      latestLedger: sim.latestLedger,
      evidence: label + '.json',
      hash: null,
    };
  }
  if (sim.error) throw Error(label + ' simulation failed: ' + sim.error.slice(0, 260));
  assert.equal(sim.results?.length, 1);
  return {
    tx,
    sim,
    ledger: sim.latestLedger,
    retval: scValToNative(xdr.ScVal.fromXDR(sim.results[0].xdr, 'base64')),
  };
}
export async function invoke(stage, step, alias, id, method, args) {
  assert(!exists('pending.json'), 'Reconcile the pending hash first');
  const source = key(alias).publicKey();
  const { tx, sim } = await simulate('simulations/' + stage + '-' + step, source, id, method, args);
  const final = rpc.assembleTransaction(tx, sim).build();
  const rec = await submit(stage, step, final, alias);
  assert.equal(rec.source, source);
  assert.equal(rec.signatures, 1);
  assert.deepEqual(rec.calls, [{ fn: method, contract: id }]);
  return rec;
}
export async function proof(circuit, witness) {
  const { loadCircuit } = await import('stellar-confidential-token-sdk/proving/artifacts');
  const prover = new sdk.CircuitProver(loadCircuit(circuit));
  try {
    const result = await prover.prove(witness.inputs);
    assert.equal(await prover.verify(result), true, 'Local proof verification failed');
    return result.proof;
  } finally {
    await prover.destroy();
  }
}
export async function connect() {
  await guard();
  assert(!exists('pending.json'), 'Reconcile the pending hash first');
  const a = load('accounts.json'),
    c = load('contracts.json'),
    binding = load('02-deploy/binding.json');
  const client = clientFor(c);
  assert.equal(c.token, binding.sdkTarget);
  assert.equal(c.verifier, VERIFIER);
  assert.equal(
    hex(await client.auditorKey(0)),
    hex(sdk.auditorPublicKey(auditorSecret())),
    'Auditor binding failed',
  );
  assert.deepEqual(await sdk.readComplianceConfig(client, c.token), {
    policy: c.allowlist,
    sacPassthrough: true,
  });
  for (const alias of aliases) assert.equal(key(alias).publicKey(), a[alias]);
  return { a, c, client, binding };
}
