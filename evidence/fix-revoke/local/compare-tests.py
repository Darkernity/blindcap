"""Reconcile the archived workspace suites and this run by suite and case."""
from pathlib import Path
from collections import Counter
import hashlib,json,re
d=Path(__file__).resolve().parent
def read(name):
    log=(d/name).read_text()
    totals=re.findall(r'^test result: ok\. (\d+) passed; 0 failed; 0 ignored; 0 measured; 0 filtered out;',log,re.M)
    lines=re.findall(r'^test (.*) \.\.\. ok$',log,re.M)
    assert len(totals)==len(re.findall(r'^test result:',log,re.M))>0 and sum(map(int,totals))==len(lines)
    if name.endswith("workspace.log"):
        assert log.endswith("=== END WORKSPACE ===\n")
        matches=re.findall(r'^ +Running .+?\(.*?/build/([^/]+)/[^/]+/out/.*?\)\n(.*?)^test result:',log,re.M|re.S)
        assert len(matches)==len(totals)
        assert len(set(k for k,_ in matches))==len(matches)
        tests={k:sorted(re.findall(r'^test (.*) \.\.\. ok$',s,re.M)) for k,s in matches}
        assert Counter(t for v in tests.values() for t in v)==Counter(lines)
    else:
        tests={'blindcap-token':sorted(lines)}
    return dict(passed=len(lines),failed=0,ignored=0,filtered=0,suites=len(totals)),tests
old,oldcases=read('../../rescue/workspace.log')
new,newcases=read('workspace.log')
base,basecases=read('baseline.log')
native,cases=read('native.log')
wasm,hostcases=read('release-wasm.log')
pair='blindcap-token'
assert oldcases.keys()==newcases.keys() and all(oldcases[k]==newcases[k] for k in oldcases if k!=pair)
assert basecases[pair]==oldcases[pair] and cases==hostcases and cases[pair]==newcases[pair]
before='test::mandates::forced_revoke_leaves_a_policy_the_owner_can_clear'
after='test::mandates::forced_revoke_clears_the_policy_and_owner_clear_is_idempotent'
common=set(basecases[pair])&set(cases[pair])
assert set(basecases[pair])-common=={before} and after in cases[pair]
added=sorted(set(cases[pair])-common-{after})
red=(d/'regression-before-fix.log').read_text()
assert sorted(re.findall(r'^test (.*) \.\.\. (?:ok|FAILED)$',red,re.M))==cases[pair]
failures=sorted(re.findall(r'^test (.*) \.\.\. FAILED$',red,re.M))
assert len(failures)==3 and '37 passed; 3 failed' in red
code=(d/'blindcap_token.wasm').read_bytes()
digest=hashlib.sha256(code).hexdigest()
assert (d/'release-wasm.log').read_text().startswith(digest) and digest in (d/'rebuild.log').read_text()
out={'archivedWorkspace':old,'baselineNative':base,'oldImplementationNewTestsFailed':failures,
     'native':native,'releaseWasm':wasm,'workspace':new,'unchangedOtherSuites':len(oldcases)-1,
     'previousCasesSameName':len(common),'updatedExpectation':{'from':before,'to':after},'newCases':added,
     'wasm':{'bytes':len(code),'sha256':digest},'nativeAndWasmCases':cases[pair]}
(d/'test-summary.json').write_text(json.dumps(out,indent=2)+'\n')
print(json.dumps({k:v for k,v in out.items() if k!='nativeAndWasmCases'},indent=2))
