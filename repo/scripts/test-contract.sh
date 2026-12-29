#!/usr/bin/env bash
# Run this script at the Cargo workspace root. It prints an auditable source + test transcript.
set -euo pipefail
echo '=== BlindCap contract tests ==='
date -u '+%Y-%m-%dT%H:%M:%SZ'
rustc --version
cargo --version
for source in examples/confidential/{compliant-token/src/test.rs,blindcap-token/src/test.rs,blindcap-token/src/test/mandates.rs}; do
  printf '\n=== SOURCE %s ===\n' "$source"
  sha256sum "$source"
  cat "$source"
  printf '\n=== END SOURCE %s ===\n' "$source"
done
printf '\n=== NATIVE | cargo test --locked -p blindcap-token ===\n'
cargo test --locked -p blindcap-token
printf '\n=== BASELINE | cargo test --locked -p confidential-compliant-token-example ===\n'
cargo test --locked -p confidential-compliant-token-example
echo '=== END NATIVE AND BASELINE ==='
