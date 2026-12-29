"""Verify the captured Testnet responses offline using Python 3. No wallet needed.
For signatures and full Soroban decoding use evidence/fix-revoke/scenario/verify.mjs.
"""
import argparse
import base64
import csv
import hashlib
import json
from pathlib import Path
from datetime import datetime

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--original', type=Path, help='also compare the original evidence/fix-revoke directory')
source = parser.parse_args().original
target = 'CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56'
release = 'f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8'
net = 'Test SDF Network ; September 2015'
rpc = 'https://soroban-testnet.stellar.org'
horizon = 'https://horizon-testnet.stellar.org/'

def check(ok, description):
    if not ok:
        raise SystemExit('Mismatch: ' + description)

def read(name, where=root):
    return json.loads((where / (name + '.json')).read_text(encoding='utf-8'))

def sha(b):
    return hashlib.sha256(b).hexdigest()

def stamp(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00'))

files=set()
for line in (root / 'SHA256SUMS').read_text().splitlines():
    h, name = line.split('  ', 1)
    path = root / name
    check(root in path.resolve().parents and sha(path.read_bytes()) == h, name)
    files.add(name)
print('SHA-256 OK for',len(files),'files.')
session = read('session')
scenes = session['screens']
check(session['token'] == target and read('graphics')['id'] == target, 'contract')
check(len(scenes)==15, 'viewer screens')
for k,v in scenes.items():
    for f in v['files']:
        check(f in files, f)
        if f.startswith('archive/') or not f.endswith('.json'):
            continue
        j=read(f[:-5])
        check(j['status']==200 and stamp(v['start'])<=stamp(j['sent'])<=stamp(j['received'])<=stamp(v['at']), f+' time')
        check((j['method']=='GET' and j['endpoint'].startswith(horizon) and j['request'] is None)
              or (j['method']=='POST' and j['endpoint']==rpc and j['request']['method'] in
                  ('getNetwork','getLedgerEntries','getTransaction')), f+' read only')
check(read('network')['response']['result']['passphrase']==read('batch/network')['response']['result']['passphrase']==read('batch/horizon')['response']['network_passphrase']==net,'Testnet')
# Specific to the captured ContractInstance / ContractCode XDR layouts.
j=read('instance-and-wasm')
keys=j['request']['params']['keys']
entries={v['key']:base64.b64decode(v['xdr']) for v in j['response']['result']['entries']}
instance, deployed = (entries[k] for k in keys)
h=bytes.fromhex(release)
check(instance[12:44]==base64.b32decode(target)[1:33] and instance[60:92]==h,'contract instance')
check(deployed[56:88]==h and int.from_bytes(deployed[88:92],'big')==67649,'Wasm length')
code=deployed[92:92+67649]
check(code.startswith(b'\0asm') and sha(code)==release,'Wasm bytes')
print('Stellar Testnet instance and 67,649-byte Wasm match the release SHA-256.')
with (root/'tx-hashes.tsv').open() as f:
    rows=list(csv.DictReader(f,delimiter='\t'))
hashes={r['hash'] for r in rows}
check(len(rows)==len(hashes)==23 and sum(r['step']=='pay' for r in rows)==2,'run size')
check([int(rows[i]['ledger']) for i in (0,1,15,22)]==[6490944,6490946,6490976,6490991],'ledger anchors')
log=(root/'live-readback.log').read_text().splitlines()
check(log[:-1]==['\t'.join(r[k] for k in ('stage','step','hash','ledger','status')) for r in rows], 'verifier output')
check(log[-1]=='PASS 23 transactions, 23 archived simulations and fresh public readback','verifier status')
hist={}
for who in ('admin','issuer','alice','agent','bob','charlie'):
    batch=read('batch/history-'+who)
    check('include_failed=true' in batch['endpoint'],who+' history')
    records=batch['response']['_embedded']['records']
    check(len(records)<200,who+' page')
    for record in records:
        if 6490944<=record['ledger']<=6490991:
            hist[record['hash']]=record
check(set(hist)==hashes,'Horizon coverage')
for r in rows:
    key=r['hash']
    raw=read('batch/'+key)
    t=raw['response']['result']
    u=hist[key]
    check(key==t['txHash']==raw['request']['params']['hash'] and t['status']==r['status']=='SUCCESS',key)
    check(u['successful'] and u['ledger']==t['ledger']==int(r['ledger']) and u['source_account']==r['source'],key)
    check(t['envelopeXdr']==u['envelope_xdr'] and t['resultXdr']==u['result_xdr'],key+' XDR')
    copies=[]
    if r['stage'].startswith('b') or r['step']=='token':
        copies.append(read(r['stage']+'-'+r['step'])['response']['result'])
    if source:
        copies.append(read('rpc/'+key,source)['result'])
    for c in copies:
        check(all(c[q]==t[q] for q in ('txHash','ledger','status','envelopeXdr','resultXdr')),key+' copy')
print('Recorded RPC + Horizon agree on all 23 transactions at 6490944–6490991, including 2 payments.')
force=read('horizon-force')
check(force['endpoint']==scenes['force']['foot']==horizon+'transactions/'+rows[15]['hash'] and
      force['response']['successful'] and force['response']['ledger']==6490976,'Horizon link')
for scene,idx in [('force',15),('normal',22)]:
    v=scenes[scene]['proof']
    check(v['hash']==rows[idx]['hash'] and v['method']==rows[idx]['step'] and v['ledger']==int(rows[idx]['ledger']),scene)
    check(v['removed']==[[key,rows[9]['source'],rows[11]['source']] for key in ('Delegation','MandatePolicy')],scene+' removals')
    if source:
        original=next(r for r in read('recheck/summary',source)['removals'] if r['hash']==v['hash'])
        check(all(original[k]==v[k] for k in v),scene+' decoded keys')

def result(n):
    return read('archive/'+n)['response']['result']

before, after = (read('archive/b/storage-'+m) for m in ('before','after'))
check(before['params']==after['params'] and len(before['response']['result']['entries'])==1,'matching key')
check(after['response']['result']==dict(entries=[],latestLedger=6490976),'missing persistent key')
for name,ledger,xdr in [('after-revoke',6490976,'AAAAAQ=='),('is-spender',6490976,'AAAAAAAAAAA='),
        ('frozen',6490976,'AAAAAAAAAAE='),('unfrozen',6490977,'AAAAAAAAAAA='),('roles-after',6490980,'AAAAEAAAAAEAAAAA')]:
    r=result('b/'+name)
    check(r['latestLedger']==ledger and r['results'][0]['xdr']==xdr,name)
ctrl=result('b/retry-control')
check(ctrl['latestLedger']==6490972 and not ctrl.get('error') and ctrl['results'],'control')
check(scenes['frozen']['proof']==scenes['thaw']['proof'],'argument digests')
for name,ledger,err in [('b/denied',6490970,3702),('b/retry-frozen',6490976,3601),
                         ('b/post-revoke',6490978,3504),('b-reopen/denied',6490986,3702)]:
    r=result(name)
    check(r['latestLedger']==ledger and r['error']=='HostError: Error(Contract, #%d)'%err,name)
print('Recorded revocation, missing mandate, role cleanup and simulation results match.')
for k in ('b','b-reopen'):
    d=read('disclosed-values')[k]
    a=d['paymentAudit']
    check(a['paid']==a['recipientDelta']==d['attempt']=='15000000' and a['channelsAgree'],k+' audit')
    check(a['remaining']==d['folded']=='25000000' and int(a['paid'])+int(a['remaining'])==int(a['cap'])==40000000,k+' arithmetic')
    if source:
        check(a==read(k+'/result',source)['paymentAudit'],k+' audit source')
times=read('timeline')
check(len(times['scenes'])==20 and times['fps']==24 and times['frames']==sum(v['frames'] for v in times['scenes']),'timeline')
if source:
    for p in (root/'archive').rglob('*.json'):
        check(p.read_bytes()==(source/p.relative_to(root/'archive')).read_bytes(),p.name)
    check(code==(source/'local/blindcap_token.wasm').read_bytes(),'local release')
    check((root/'tx-hashes.tsv').read_bytes()==(source/'tx-hashes.tsv').read_bytes(),'index')
    check((root/'live-readback.log').read_bytes()==(source/'verify-live.log').read_bytes(),'live log')
    tests=read('local/test-summary',source)
    check([tests[t]['passed'] for t in ('workspace','native','releaseWasm')]==read('graphics')['tests']==[2161,40,40],'tests')
    print('Original files, Wasm bytes, decoded removals, test totals and disclosed values match.')
print('PASS | Offline file checks only. No new transaction or independent decryption.')
