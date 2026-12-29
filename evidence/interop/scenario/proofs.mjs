// Optional local verification from public data. No wallet or auditor secret is used.
// This does not decrypt amounts. The rejected call never reached the on-chain verifier.
import assert from 'node:assert/strict';
import { xdr, TransactionBuilder, StrKey, scValToNative } from '@stellar/stellar-sdk';
import { CircuitProver } from 'stellar-confidential-token-sdk';
import { loadCircuit } from 'stellar-confidential-token-sdk/proving/artifacts';
import { NET, rows, load, sha } from '../../../repo/scripts/net.mjs';
const token = load('contracts.json');
const payment = load(rows().find((r) => r.step === 'pay').readback).result;
const events = xdr.TransactionMeta.fromXDR(payment.resultMetaXdr, 'base64')
  .value()
  .diagnosticEvents()
  .map((x) => x.event());
const auditorKeys = events
  .filter(
    (e) =>
      e.contractId() &&
      StrKey.encodeContract(e.contractId()) === token.auditor &&
      e.body().value().topics()[1].sym().toString() === 'get_key',
  )
  .map((e) => e.body().value().data().bytes());
assert.equal(auditorKeys.length, 2);
assert(auditorKeys[0].equals(auditorKeys[1]));
const verifyCall = events
  .map((e) => e.body().value())
  .find(
    (b) =>
      b.topics()[0].switch().name === 'scvSymbol' &&
      b.topics()[0].sym().toString() === 'fn_call' &&
      b.topics()[2].sym().toString() === 'verify_proof' &&
      StrKey.encodeContract(b.topics()[1].bytes()) === token.verifier,
  );
const prover = new CircuitProver(loadCircuit('spender_transfer'));
try {
  for (const [label, role, checkpoint] of [
    ['pay', 'bob', 'granted'],
    ['control-b', 'bob', 'paid'],
    ['denied-c', 'charlie', 'paid'],
  ]) {
    const record = load('proofs/' + label + '.json');
    const rawTx =
      label === 'pay'
        ? payment.envelopeXdr
        : load('simulations/' + label + '.json').params.transaction;
    const fn = TransactionBuilder.fromXDR(rawTx, NET).operations[0].func.invokeContract();
    const [to, data] = fn.args();
    assert.equal(scValToNative(to), load('accounts.json')[role]);
    assert.equal(sha(data.bytes()), record.payloadSha256);
    const { payload: p, proof } = scValToNative(xdr.ScVal.fromXDR(data.bytes()));
    const read = load('reads/' + checkpoint + '/entries.json');
    function entry(name) {
      const item = read.response.result.entries.find((x) => x.key === read.requests[name]);
      return scValToNative(xdr.LedgerEntryData.fromXDR(item.xdr, 'base64').contractData().val());
    }
    const d = entry('delegation');
    assert.equal(entry(role).auditor_id, 0);
    assert.equal(entry('alice').auditor_id, 0);
    // Same public input order as repo/packages/confidential/src/storage.rs:785-804.
    const pi = Buffer.concat([
      d.allowance_commitment,
      d.allowance_salt,
      entry('settlement').spending_public_key,
      entry(role).viewing_public_key,
      ...auditorKeys,
      p.c_a_new,
      p.c_transfer,
      p.r_e_point,
      p.v_tilde,
      p.a_tilde_new,
      p.sigma_a_new,
      p.v_tilde_aud_r,
      p.r_tilde_aud_r,
      p.v_tilde_aud_s,
      p.a_tilde_aud_s,
      p.r_tilde_aud_s,
    ]);
    assert.equal(pi.length, 800);
    if (label === 'pay') {
      assert(pi.equals(verifyCall.data().vec()[1].bytes()));
      assert(proof.equals(verifyCall.data().vec()[2].bytes()));
    }
    const publicInputs = pi
      .toString('hex')
      .match(/.{64}/g)
      .map((v) => '0x' + v);
    assert(await prover.verify({ proof, publicInputs }));
    console.log(
      'PASS local SDK proof verification',
      label,
      'inputs sha256',
      sha(pi),
      'proof bytes',
      proof.length,
    );
  }
} finally {
  await prover.destroy();
}
