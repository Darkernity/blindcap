#!/usr/bin/env bash
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
runtime=${BLINDCAP_RUNTIME:?Set BLINDCAP_RUNTIME to a new absolute directory}
[[ $runtime = /* && ! -e $runtime ]] || { echo 'Use a fresh absolute path for BLINDCAP_RUNTIME' >&2; exit 2; }
mkdir -p "$runtime"/{sdk,tools,home,tmp}
export HOME="$runtime/home" TMPDIR="$runtime/tmp" XDG_CACHE_HOME="$runtime/home/.cache" XDG_DATA_HOME="$runtime/home/.local/share" XDG_CONFIG_HOME="$runtime/home/.config"
export npm_config_cache="$runtime/home/.npm"
cp "$here"/runtime/package{,-lock}.json "$runtime/tools/"
npm ci --prefix "$runtime/tools" --ignore-scripts --no-audit --no-fund --no-update-notifier
cd "$runtime/sdk"
rev=aad17069714713bcb36fa376d0f2a87743e8e2a7
curl -fsSL --proto '=https' --max-time 90 --retry 2 "https://codeload.github.com/brozorec/stellar-confidential-token-sdk/tar.gz/$rev" -o ../sdk.tgz
echo 'f454ac7bdf1343f7eba4f2dcb70c7ac696b2b929cebb351d57211685782f12f5  ../sdk.tgz' | sha256sum -c -
tar -xzf ../sdk.tgz --strip-components=1
echo 'd257fa29b719af9a95dbe249233b7de92bc3d5fe1bd3df9b8e846ca0a8f2e0df  pnpm-lock.yaml' | sha256sum -c -
../tools/node_modules/.bin/pnpm install --frozen-lockfile --ignore-scripts --store-dir "$runtime/store"
node_modules/.bin/tsc -p tsconfig.json
cp "$here/runtime/sdk-loader.mjs" .
echo '47d53ccebb8573e72d14c2254b635f226dcfa0091985c3e6a4ba4486fe6c0033  dist/index.js' | sha256sum -c -
node --import ./sdk-loader.mjs --input-type=module -e 'import { ChainClient } from "stellar-confidential-token-sdk"; if (!ChainClient) process.exit(1)'
