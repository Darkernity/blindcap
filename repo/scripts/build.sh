#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for package in blindcap-token confidential-allowlist-policy-example confidential-auditor-example; do
  stellar --no-cache contract build --locked --package "$package"
done
sha256sum "${CARGO_TARGET_DIR:-target}"/wasm32v1-none/release/{blindcap_token,confidential_allowlist_policy_example,confidential_auditor_example}.wasm
