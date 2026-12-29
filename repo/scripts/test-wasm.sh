#!/usr/bin/env bash
# Run from the Cargo root. Only the registration fixture in a disposable copy changes.
set -euo pipefail
root=$PWD
export BLINDCAP_TOKEN_WASM="$root/target/wasm32v1-none/release/blindcap_token.wasm"
test -s "$BLINDCAP_TOKEN_WASM"
sha256sum "$BLINDCAP_TOKEN_WASM"
work=$(mktemp -d "$root/target/blindcap-host.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
tar --exclude=test_snapshots -cf - Cargo.toml Cargo.lock examples packages rust-toolchain.toml | tar -xf - -C "$work"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$root/target/wasm-host-build}"
cd "$work"
fork=examples/confidential/blindcap-token
sed -i '/^    BlindCapTokenContract as CompliantTokenContract,$/d' "$fork/src/contract.rs"
cat >> "$fork/src/contract.rs" <<'RS'
#[cfg(test)]
#[allow(non_upper_case_globals)]
pub(crate) const CompliantTokenContract: &[u8] = include_bytes!(env!("BLINDCAP_TOKEN_WASM"));
RS
for f in "$fork/src/test.rs" "$fork/src/test/mandates.rs" examples/confidential/compliant-token/src/test.rs; do
  cmp "$f" "$root/$f"
done
cargo test --locked -p blindcap-token
