// Worker for demo.mjs. Public test keys only. No configurable network, no secret arguments.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  Account,
  Address,
  Asset,
  Contract,
  Keypair,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import {
  RPC,
  HORIZON,
  NET,
  VERIFIER,
  addr,
  guard,
  hex,
  instance,
  invoke,
  key,
  keys,
  load,
  proof,
  raw,
  rows,
  save,
  sha,
  simulate,
  submit,
  clientFor,
} from '../repo/scripts/net.mjs';

const release = (file) => readFileSync(new URL('../evidence/fix-revoke/' + file, import.meta.url));
const fixed = JSON.parse(release('contracts.json'));
const wasm = release('local/blindcap_token.wasm');
const code = 'f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8';
const auditorKey =
  '0c383192f548c0a4540e7ceb389337785dd0afb80bc76fe6a1d21a570a381cf409f34bf59523722c798a6c12414d06394e7983172573a3fe4a0ed6e613651342';
const names = ['alice', 'agent', 'bob', 'charlie'];
const deposit = 10000000n,
  cap = 4000000n,
  pay = 1500000n; // stroops
const symbol = (name) => xdr.ScVal.scvSymbol(name);
const server = new rpc.Server(RPC);
const txUrl = (hash) => HORIZON + '/transactions/' + hash;
const stage = 'demo';
const a = {};
const c = { verifier: VERIFIER, auditor: fixed.auditor, underlying: Asset.native().contractId(NET) };
const simInfo = {};
function receipt(r) {
  const tx = TransactionBuilder.fromXDR(load(r.readback).result.envelopeXdr, NET);
  assert.equal(tx.signatures.length, 1);
  assert(Keypair.fromPublicKey(r.source).verify(tx.hash(), tx.signatures[0].signature()));
  console.log(txUrl(r.hash));
  return r;
}
function meta(r) {
  return xdr.TransactionMeta.fromXDR(load(r.readback).result.resultMetaXdr, 'base64').value();
}
async function deploy() {
  const map = (name, val) => new xdr.ScMapEntry({ key: symbol(name), val });
  // All four accounts pass the native SAC gate. No external policy manager is needed.
  const config = xdr.ScVal.scvMap([
    map('policy', xdr.ScVal.scvVoid()),
    map('sac_passthrough', xdr.ScVal.scvBool(true)),
  ]);
  const op = Operation.createCustomContract({
    address: new Address(a.alice),
    wasmHash: Buffer.from(code, 'hex'),
    constructorArgs: [addr(a.alice), addr(c.underlying), addr(c.verifier), addr(c.auditor), config],
  });
  const tx = new TransactionBuilder(await server.getAccount(a.alice), {
    fee: '1000',
    networkPassphrase: NET,
  })
    .addOperation(op)
    .setTimeout(180)
    .build();
  const result = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(result)) throw Error('Deploy simulation: ' + result.error.slice(0, 200));
  if (rpc.Api.isSimulationRestore(result)) throw Error('Testnet contract code expired. No deploy sent.');
  const expected = scValToNative(result.result.retval);
  assert.match(expected, /^C[A-Z2-7]{55}$/);
  assert.notEqual(expected, fixed.token);
  const r = receipt(await submit(stage, 'deploy', rpc.assembleTransaction(tx, result).build(), 'alice'));
  c.token = scValToNative(meta(r).sorobanMeta().returnValue());
  assert.equal(c.token, expected);
  save('contracts.json', c);
  const binding = await instance(c.token, 'instance');
  assert.equal(binding.hash, code);
  for (const [name, value] of Object.entries({
    Admin: a.alice,
    Verifier: c.verifier,
    Auditor: c.auditor,
    UnderlyingAsset: c.underlying,
  }))
    assert.equal(binding.storage[name], value);
  assert.equal(binding.storage.Config.sac_passthrough, true);
  assert.equal(binding.storage.Config.policy ?? null, null);
  console.log('Instance', c.token, 'Wasm SHA-256', code);
  return r;
}
async function call(step, role, method, args) {
  console.log('Submitting', step, 'as', role);
  return receipt(await invoke(stage, step, role, c.token, method, args));
}
async function check(name, method, args, expected) {
  const r = await simulate('checks/' + name, a.alice, c.token, method, args);
  const value = r.retval ?? null;
  assert.deepEqual(value, expected, name);
  if (expected === null)
    assert.equal(xdr.ScVal.fromXDR(r.sim.results[0].xdr, 'base64').switch().name, 'scvVoid');
  simInfo[name] = { method, ledger: r.ledger, value, hash: null };
  console.log(
    'READ',
    method,
    expected === null ? 'None (scvVoid)' : JSON.stringify(value),
    'ledger',
    r.ledger,
  );
}
async function tryPayment(name, args, code, message) {
  // Deliberately unsigned. Even an unexpected simulation success cannot submit this path.
  const r = await simulate('checks/' + name, a.agent, c.token, 'confidential_transfer_from', args, code);
  simInfo[name] = {
    method: 'confidential_transfer_from',
    ledger: r.latestLedger,
    code,
    message,
    hash: null,
  };
  console.log('SIMULATION ONLY', message, '#' + code, 'no signature, no broadcast');
}
async function storage(pair, expected) {
  const entry = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: addr(c.token).address(),
      durability: xdr.ContractDataDurability.persistent(),
      key: xdr.ScVal.scvVec([symbol('MandatePolicy'), ...pair]),
    }),
  );
  const params = { keys: [entry.toXDR('base64')] };
  const response = await raw('getLedgerEntries', params);
  const name = expected ? 'storage-before' : 'storage-after';
  save('checks/' + name + '.json', { params, response });
  const { entries, latestLedger } = response.result;
  if (expected) {
    assert.equal(entries.length, 1);
    assert.equal(entries[0].key, params.keys[0]);
    assert.deepEqual(
      scValToNative(xdr.LedgerEntryData.fromXDR(entries[0].xdr, 'base64').contractData().val()),
      expected,
    );
  } else assert.deepEqual(entries, []);
  console.log('READ persistent MandatePolicy', expected ? '[B]' : 'entries: []', 'ledger', latestLedger);
}
function query(token, owner, agent) {
  // Fixed read-only call for the static page. No timeout, account secret or signature.
  const tx = new TransactionBuilder(new Account(owner, '0'), { fee: '1000', networkPassphrase: NET })
    .addOperation(new Contract(token).call('get_mandate', addr(owner), addr(agent)))
    .setTimeout(0)
    .build();
  return { token, owner, agent, transaction: tx.toXDR() };
}

async function run() {
  assert.equal(wasm.length, 67649);
  assert.equal(sha(wasm), code);
  assert.equal(fixed.verifier, VERIFIER);
  assert.equal(rows().length, 0);
  await guard();
  console.log('RPC and Horizon confirmed Testnet.');
  for (const role of names) {
    const id = (a[role] = key(role).publicKey());
    const entry = xdr.LedgerKey.account(
      new xdr.LedgerKeyAccount({ accountId: addr(id).address().accountId() }),
    );
    const r = await raw('getLedgerEntries', { keys: [entry.toXDR('base64')] });
    const account = r.result.entries[0];
    const fund = 'Use Testnet only: https://friendbot.stellar.org/?addr=' + id;
    if (!account) throw Error(role + ' has no Testnet account. ' + fund);
    const state = xdr.LedgerEntryData.fromXDR(account.xdr, 'base64').account();
    const reserve = BigInt(2 + state.numSubEntries()) * 5000000n;
    if (BigInt(state.balance().toString()) < reserve + (role === 'alice' ? deposit : 0n) + 10000000n)
      throw Error(role + ' needs spare test XLM for reserves and fees. ' + fund);
    assert(
      state.thresholds()[0] >= Math.max(1, state.thresholds()[2]),
      role + ' must be a single signer.',
    );
    console.log(role, id);
  }
  assert.equal(new Set(Object.values(a)).size, 4, 'Use four distinct Testnet identities.');
  save('accounts.json', a);
  const aud = await clientFor({ ...c, token: fixed.token }).auditorKey(0);
  assert.equal(hex(aud), auditorKey);
  console.log('01 Deploy the fixed code. Owner = admin. Deposit 1 test XLM.');
  const deployment = await deploy();
  const client = clientFor(c);
  const conf = {};
  for (const name of names) {
    console.log('Generating and verifying register proof for', name);
    const k = (conf[name] = keys(name, c.token));
    const w = sdk.buildRegisterWitness(k, a[name]);
    const data = sdk.encodeRegisterData(w, await proof('register', w));
    await call('register_' + name, name, 'register', [addr(a[name]), xdr.ScVal.scvU32(0), data]);
    const acct = await client.confidentialBalance(a[name]);
    assert(acct?.spendingKey.equals(k.Y) && acct.viewingPublicKey.equals(k.PVK) && acct.auditorId === 0);
  }
  const owner = addr(a.alice),
    pair = [owner, addr(a.agent)];
  await call('deposit', 'alice', 'deposit', [owner, owner, nativeToScVal(deposit, { type: 'i128' })]);
  await call('merge', 'alice', 'merge', [owner]);
  const wallet = (role) =>
    new sdk.StateEngine({
      client,
      keys: conf[role],
      address: a[role],
      fromLedger: deployment.ledger,
      store: new sdk.MemoryStore(),
    });
  const buyer = wallet('alice');
  await buyer.sync();
  const opening = await buyer.spendableForProof();
  assert.equal(opening.v, deposit);
  const agent = new sdk.SpenderWallet({ client, keys: conf.agent, address: a.agent });
  await check('initial', 'get_mandate', pair, null);
  console.log('02 Set mandate to B only.');
  await call('set_mandate', 'alice', 'set_mandate', [...pair, xdr.ScVal.scvVec([addr(a.bob)])]);
  await check('listed', 'get_mandate', pair, [a.bob]);
  console.log('03 Grant 0.4 test XLM to the agent. Generating set_spender proof.');
  const grant = sdk.buildSetSpenderWitness({
    keys: conf.alice,
    v: opening.v,
    r: opening.r,
    amount: cap,
    spender: a.agent,
    yOp: conf.agent.Y,
    kAudS: aud,
  });
  const grantData = sdk.encodeSetSpenderData(grant, await proof('set_spender', grant));
  await call('set_spender', 'alice', 'set_spender', [
    ...pair,
    xdr.ScVal.scvU32((await client.latestLedger()) + 20000),
    grantData,
  ]);
  assert.equal((await agent.allowance(a.alice)).v, cap);
  console.log('READ active allowance', String(cap), 'stroops');
  async function payment(role) {
    const allowance = await agent.allowanceForProof(a.alice);
    const w = sdk.buildSpenderTransferWitness({
      keys: conf.agent,
      allowance,
      amount: pay,
      pvkRecipient: conf[role].PVK,
      kAudR: aud,
      kAudS: aud,
    });
    const data = sdk.encodeSpenderTransferData(w, await proof('spender_transfer', w));
    return [addr(a.agent), owner, addr(a[role]), data];
  }
  console.log('04 Pay B 0.15 test XLM. Generating spender_transfer proof.');
  const paid = await call('pay_b', 'agent', 'confidential_transfer_from', await payment('bob'));
  assert.equal(paid.source, a.agent);
  assert.equal((await wallet('bob').sync()).receiving.v, pay);
  const before = await agent.allowance(a.alice);
  assert.equal(before.v, cap - pay);
  console.log('READ B received', String(pay), 'stroops. Remaining', String(before.v), 'stroops');
  console.log('05 Try the same amount to C. Generating a fresh proof.');
  await tryPayment('deny-c', await payment('charlie'), 3702, 'VendorNotAllowed');
  const after = await agent.allowance(a.alice);
  assert.equal(after.v, before.v);
  assert.equal(hex(after.cA), hex(before.cA));
  assert.equal((await wallet('charlie').sync()).receiving.v, 0n);
  await check('still-listed', 'get_mandate', pair, [a.bob]);
  // Reuse the identical valid second payment in both retries, including its proof.
  const retry = await payment('bob');
  const ctrl = await simulate('checks/control-b', a.agent, c.token, 'confidential_transfer_from', retry);
  simInfo['control-b'] = {
    ledger: ctrl.ledger,
    method: 'confidential_transfer_from',
    hash: null,
    value: 'success',
  };
  console.log('SIMULATION ONLY B retry accepted before revocation at', ctrl.ledger, 'no broadcast');
  await storage(pair, [a.bob]);
  console.log('06 Grant freezer and clawback to the owner/admin. Freeze and force revoke.');
  for (const role of ['freezer', 'clawback'])
    await call('grant_' + role, 'alice', 'grant_role', [owner, symbol(role), owner]);
  await call('freeze', 'alice', 'freeze', [owner, owner]);
  const revoked = await call('force_revoke', 'alice', 'force_revoke_spender', [...pair, owner]);
  await check('after-revoke', 'get_mandate', pair, null);
  assert(simInfo['after-revoke'].ledger >= revoked.ledger);
  await storage(pair, null);
  const removed = meta(revoked)
    .operations()[0]
    .changes()
    .filter((k) => k.switch().name === 'ledgerEntryRemoved' && k.value().switch().name === 'contractData')
    .map((k) => {
      const d = k.value().contractData();
      assert.equal(Address.fromScAddress(d.contract()).toString(), c.token);
      assert.equal(d.durability().name, 'persistent');
      return scValToNative(d.key());
    })
    .sort();
  assert.deepEqual(removed, [
    ['Delegation', a.alice, a.agent],
    ['MandatePolicy', a.alice, a.agent],
  ]);
  console.log('READ force_revoke_spender metadata removed Delegation and MandatePolicy for this pair');
  await check('inactive', 'is_spender', pair, false);
  await check('frozen', 'is_frozen', [owner], true);
  await tryPayment('frozen-b', retry, 3601, 'AccountFrozen');
  await call('unfreeze', 'alice', 'unfreeze', [owner, owner]);
  await check('unfrozen', 'is_frozen', [owner], false);
  console.log('07 Retry B after unfreezing, with the same arguments as the accepted simulation.');
  await tryPayment('retry-b', retry, 3504, 'DelegationNotFound');
  assert.equal(await agent.allowance(a.alice), null);
  for (const role of ['clawback', 'freezer'])
    await call('remove_' + role, 'alice', 'renounce_role', [symbol(role), owner]);
  await check('roles', 'get_existing_roles', [], []);
  const end = await wallet('alice').sync();
  assert.equal(end.spendable.v, deposit - pay);
  assert.equal(scValToNative(await client.simulate(c.underlying, 'balance', [addr(c.token)])), deposit);
  console.log(
    'READ final owner',
    String(end.spendable.v),
    'stroops. B',
    String(pay),
    'C 0. Total',
    String(deposit),
  );
  const prior = JSON.parse(release('accounts.json'));
  const queries = {
    demo: query(c.token, a.alice, a.agent),
    fixed: query(fixed.token, prior.alice, prior.agent),
  };
  for (const [label, q] of Object.entries(queries)) {
    const { result } = await raw('simulateTransaction', { transaction: q.transaction });
    if (result.error) throw Error('Live read ' + label + ': ' + result.error.slice(0, 200));
    if (label === 'demo') assert.equal(result.results[0].xdr, xdr.ScVal.scvVoid().toXDR('base64'));
    console.log('READ', label, 'get_mandate', result.results[0].xdr, 'ledger', result.latestLedger);
  }
  const receipts = rows();
  assert.equal(receipts.length, 17);
  save('run.json', {
    network: NET,
    accounts: a,
    contracts: c,
    code,
    queries,
    receipts,
    checks: simInfo,
    removed,
  });
  console.log('PASS', receipts.length, 'confirmed transactions. RPC simulations and reads excluded.');
}
try {
  await run();
} catch (e) {
  console.error('STOP:', e.message.slice(0, 440));
  process.exitCode = 1;
}
