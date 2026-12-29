#!/usr/bin/env bash
# One isolated Testnet run. No private keys or prior deployment are needed.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/.." && pwd)
: "${BLINDCAP_RUNTIME:?Run install-sdk.sh with BLINDCAP_RUNTIME set first}"
loader="$(realpath "$BLINDCAP_RUNTIME")/sdk/sdk-loader.mjs"
test -f "$loader"
mode=${1:-verify}
if [[ "$mode" == verify || "$mode" == live-readback ]]; then
  export RESCUE_OUT="$root/evidence/testnet"
  export RESCUE_HOME="$BLINDCAP_RUNTIME/readonly"
  flags=()
  if [[ "$mode" == live-readback ]]; then flags+=(--live); fi
  exec node --import "$loader" "$here/verify.mjs" "${flags[@]}"
fi
[[ "$mode" == run ]] || { echo 'Use verify, live-readback or run.' >&2; exit 2; }
: "${BLINDCAP_RUN:?Choose a new absolute directory outside the repository}"
[[ "$BLINDCAP_RUN" = /* && ! -e "$BLINDCAP_RUN" ]] || { echo 'Each run needs a new directory.' >&2; exit 2; }
case "$(realpath -m "$BLINDCAP_RUN")/" in "$root"/*) echo 'Keep keys outside the repository.' >&2; exit 2;; esac
export RESCUE_HOME="$BLINDCAP_RUN/private" RESCUE_OUT="$BLINDCAP_RUN/evidence"
export RESCUE_WASM=${RESCUE_WASM:-"$root/target/wasm32v1-none/release"}
for name in blindcap_token confidential_auditor_example confidential_allowlist_policy_example; do
  test -r "$RESCUE_WASM/$name.wasm" || { echo "Build $name first." >&2; exit 2; }
done
export DEPOSIT=${DEPOSIT:-200000000} ALLOWANCE=${ALLOWANCE:-40000000} PAYMENT=${PAYMENT:-15000000} OVER=${OVER:-30000000} VENDORS=${VENDORS:-bob,charlie}
node --input-type=module - <<'JS'
import assert from 'node:assert/strict';
const [pool,cap,pay,over]=['DEPOSIT','ALLOWANCE','PAYMENT','OVER'].map(k=>BigInt(process.env[k]));
assert(cap>pay && pay>0n && over>cap-pay && pool>=4n*pay+cap);
assert.deepEqual(process.env.VENDORS.split(',').sort(),['bob','charlie']);
JS
mkdir -p "$RESCUE_HOME"/{home,tmp} "$RESCUE_OUT"
export HOME="$RESCUE_HOME/home" TMPDIR="$RESCUE_HOME/tmp" XDG_CONFIG_HOME="$RESCUE_HOME/home/.config"
export XDG_CACHE_HOME="$HOME/.cache" XDG_DATA_HOME="$HOME/.local/share"
cd "$RESCUE_HOME"
run_blindcap_script() {
  local script=$1
  shift
  node --import "$loader" "$here/$script.mjs" "$@"
}
run_blindcap_script prepare
run_blindcap_script deploy
run_blindcap_script onboard
for stage in a-control a-policy b b-reopen boundary; do run_blindcap_script stage "$stage"; done
run_blindcap_script replay
run_blindcap_script verify --live --save
