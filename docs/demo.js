'use strict';
// The only live requests are a network check and an unsigned get_mandate simulation.
// Both envelopes are fixed public read queries from record/run.json.
const el = (id) => document.getElementById(id);
const setup = el('setup');
el('setup-btn').addEventListener('click', (event) => {
  setup.hidden = !setup.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!setup.hidden));
});

const copy = el('copy');
let reset;
copy.addEventListener('click', async () => {
  const label = copy.querySelector('span');
  clearTimeout(reset);
  el('copy-error').textContent = '';
  try {
    await navigator.clipboard.writeText(el('cmd').textContent);
    label.textContent = 'Copied';
    reset = setTimeout(() => {
      label.textContent = 'Copy command';
    }, 2200);
  } catch {
    label.textContent = 'Copy command';
    const selection = window.getSelection();
    selection.selectAllChildren(el('cmd'));
    el('copy-error').textContent = 'Clipboard unavailable. Copy the selected command manually.';
  }
});

const selector = el('contract');
const result = el('result');
const button = el('read');
const readLabel = button.querySelector('span');

function clearResult() {
  result.classList.remove('error');
  result.replaceChildren();
  readLabel.textContent = 'Read from Testnet';
}
selector.addEventListener('change', clearResult);
async function rpc(method, params, signal) {
  const response = await fetch('https://soroban-testnet.stellar.org', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    redirect: 'error',
    signal,
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!response.ok) throw Error('Testnet RPC returned HTTP ' + response.status);
  const body = await response.json();
  if (body.error || body.result?.error) {
    const failure = body.error?.message || body.result?.error;
    throw Error(String(failure).split('\n')[0].slice(0, 160));
  }
  if (!body.result) throw Error('Testnet RPC returned no result');
  return body.result;
}

function mandate(encoded) {
  // XDR ScVal: scvVoid = None. An explicitly stored empty vector blocks everyone.
  if (encoded === 'AAAAAQ==') return 'None (no list stored)';
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const xdr = new DataView(bytes.buffer);
  if (bytes.length < 12 || xdr.getUint32(0) !== 16 || xdr.getUint32(4) !== 1)
    throw Error('Unexpected mandate data');
  const n = xdr.getUint32(8);
  if (n > 5 || (n === 0 && bytes.length !== 12) || (n > 0 && bytes.length < 12 + n * 40))
    throw Error('Unexpected list size');
  return n === 0
    ? '[] (all recipients blocked)'
    : 'List present (' + n + (n === 1 ? ' recipient)' : ' recipients)');
}
button.addEventListener('click', async () => {
  const { transaction, token, owner, agent } = selector.selectedOptions[0].dataset;
  clearResult();
  selector.disabled = button.disabled = true;
  readLabel.textContent = 'Reading…';
  result.textContent = 'Checking the selected owner and agent on Stellar Testnet…';
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 22000);
  try {
    const network = await rpc('getNetwork', {}, ctrl.signal);
    if (network.passphrase !== 'Test SDF Network ; September 2015') throw Error('Wrong Stellar network');
    const data = await rpc('simulateTransaction', { transaction }, ctrl.signal);
    if (
      !Number.isSafeInteger(data.latestLedger) ||
      data.latestLedger < 1 ||
      data.results?.length !== 1 ||
      !data.results[0].xdr
    )
      throw Error('Missing ledger or contract result');
    const val = mandate(data.results[0].xdr);
    const headline = document.createElement('strong');
    headline.textContent = 'get_mandate → ' + val + ' · Ledger ' + data.latestLedger;
    result.replaceChildren(
      headline,
      document.createElement('br'),
      'Unsigned RPC read. No transaction sent.',
    );
    for (const [name, value] of Object.entries({
      Contract: token,
      Owner: owner,
      Agent: agent,
      'Result XDR': data.results[0].xdr,
    })) {
      const code = document.createElement('code');
      code.textContent = value;
      result.append(document.createElement('br'), name + ' ', code);
    }
    readLabel.textContent = 'Read again';
  } catch (error) {
    result.classList.add('error');
    const reason = ctrl.signal.aborted ? 'Testnet RPC timed out' : error.message;
    result.textContent = 'Live read failed. ' + reason + '. The recorded run is still available above.';
    readLabel.textContent = 'Retry read';
  } finally {
    clearTimeout(timeout);
    selector.disabled = button.disabled = false;
  }
});
