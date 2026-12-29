// Borrow only the existing operator's Testnet identity. Account-specific proof keys stay in memory.
import assert from 'node:assert/strict';
import * as sdk from 'stellar-confidential-token-sdk';
import {
  connect, instance, key, load, rows, invoke, addr, simulate,
} from '../../../repo/scripts/net.mjs';

export async function setup(tag) {
  const { a, c, binding, client } = await connect();
  const settlement = load('settlement.json');
  const id = settlement.id;
  assert.equal(c.token, 'CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56');
  const [target, caller] = await Promise.all([
    instance(c.token, 'reads/' + tag + '/token'),
    instance(id, 'reads/' + tag + '/settlement'),
  ]);
  assert.equal(target.hash, 'f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8');
  assert.equal(caller.hash, settlement.sha256);
  assert.deepEqual(caller.storage.config, [c.token, a.alice, a.agent]);
  assert.equal(c.allowlist, binding.config.policy);
  const root = key('agent').sign(Buffer.from(sdk.skSigningPayload(c.token, id)));
  const derived = sdk.deriveSk(root, c.token, id);
  const operatorKeys = sdk.deriveKeys(derived.sk, derived.addrF);
  const find = (step) => rows().find(r => r.step === step);
  async function send(step, alias, contract, method, args) {
    const r = find(step);
    if (r) {
      assert.equal(r.status, 'SUCCESS');
      assert.equal(r.source, a[alias]);
      assert.deepEqual(r.calls, [{fn:method,contract}]);
      return r;
    }
    return invoke('interop', step, alias, contract, method, args);
  }
  const policy = async (label, who = id) =>
    (await simulate('reads/' + label, a.admin, c.allowlist, 'is_authorized', [addr(who),addr(c.token)])).retval;
  return {a, c, binding, client, id, operatorKeys, find, send, policy};
}
