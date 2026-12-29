import assert from 'node:assert/strict';
import { xdr, scValToNative } from '@stellar/stellar-sdk';
import * as sdk from 'stellar-confidential-token-sdk';
import { addr, keys, hex, raw, save, simulate, sha } from '../../../repo/scripts/net.mjs';
import { setup } from './setup.mjs';

export async function context(tag) {
  const env = await setup(tag);
  const { a, c, binding, client, id, operatorKeys } = env;
  const pair = [addr(a.alice),addr(id)];
  const names = ['alice', 'agent', 'bob', 'charlie', 'settlement'];
  const ids = {...a, settlement:id};
  const conf = Object.fromEntries(names.map(role=>[role, role==='settlement' ? operatorKeys : keys(role,c.token)]));
  const spender = new sdk.SpenderWallet({client,keys:operatorKeys,address:id});
  const holder = role => new sdk.StateEngine({
    client,keys:conf[role],address:ids[role],fromLedger:binding.ledger,store:new sdk.MemoryStore()
  });
  const auditor = await client.auditorKey(0);
  const ledgerKey = (kind, who) => xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
    contract:addr(c.token).address(), durability:xdr.ContractDataDurability.persistent(),
    key:xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(kind), ...(who ? [addr(who)] : pair)]),
  })).toXDR('base64');
  const requests = {mandate:ledgerKey('MandatePolicy'),delegation:ledgerKey('Delegation')};
  for (const name of names) requests[name]=ledgerKey('Account',ids[name]);
  async function snapshot(label, expectedList, expectedValue) {
    const base = 'reads/' + label + '/';
    const params = {keys:Object.values(requests)};
    const response = await raw('getLedgerEntries', params);
    save(base+'entries.json',{requests,params,response});
    const values = {}, fingerprints = {};
    for (const [role,k] of Object.entries(requests)) {
      const entry = response.result.entries.find(r => r.key === k);
      if (!entry) { values[role]=null; fingerprints[role]=null; continue; }
      const field = xdr.LedgerEntryData.fromXDR(entry.xdr,'base64').contractData().val();
      values[role]=scValToNative(field);
      fingerprints[role]=sha(field.toXDR());
    }
    const [m, pool, ownersView, spendersView, active] = await Promise.all([
      simulate(base+'mandate',a.alice,c.token,'get_mandate',pair),
      simulate(base+'pool',a.alice,c.underlying,'balance',[addr(c.token)]),
      holder('alice').delegation(id), spender.allowance(a.alice), client.isSpender(a.alice,id)
    ]);
    assert.deepEqual(m.retval ?? null,expectedList);
    assert.deepEqual(values.mandate,expectedList);
    assert.equal(ownersView?.v ?? null, expectedValue);
    assert.equal(spendersView?.v ?? null, expectedValue);
    assert.equal(active,expectedValue !== null);
    if (active) {
      assert.equal(values.delegation.allowance_commitment.toString('hex'),hex(spendersView.cA));
      assert.equal(values.delegation.live_until_ledger,spendersView.liveUntilLedger);
    } else assert.equal(values.delegation,null);
    const accounts = await Promise.all(names.map(async role=>{
      const entry = values[role];
      assert.equal(entry.auditor_id,0);
      assert.equal(entry.spending_public_key.toString('hex'),hex(conf[role].Y));
      assert.equal(entry.viewing_public_key.toString('hex'),hex(conf[role].PVK));
      const s = await holder(role).sync();
      assert(s.registered);
      return [role,{spendable:String(s.spendable.v),receiving:String(s.receiving.v)}];
    }));
    const balances=Object.fromEntries(accounts);
    const total=accounts.reduce((t,[,b])=>t+BigInt(b.spendable)+BigInt(b.receiving),expectedValue??0n);
    assert.equal(total,pool.retval);
    const state = {mandate:values.mandate, active, allowance:active?String(expectedValue):null,
      expiry:spendersView?.liveUntilLedger??null, balances, fingerprints, pool:String(total)};
    save(base+'state.json',{ledger:response.result.latestLedger, state});
    console.log(label,'ledger',response.result.latestLedger,'allowance',state.allowance,
      'Alice spendable',balances.alice.spendable,'B/C receiving',balances.bob.receiving,balances.charlie.receiving);
    return state;
  }
  return {...env, conf, ids, spender, holder, snapshot, pair, auditor,
    cap:4000000n, amount:1500000n, list:[a.bob]};
}
