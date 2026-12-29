// Resolve only the four locked SDK imports from this isolated runtime.
import { registerHooks } from 'node:module';
const packages = new Map(
  [
    '@stellar/stellar-sdk',
    'stellar-confidential-token-sdk',
    'stellar-confidential-token-sdk/state/json-store',
    'stellar-confidential-token-sdk/proving/artifacts',
  ].map((spec) => [spec, import.meta.resolve(spec)]),
);
registerHooks({
  resolve(spec, ctx, next) {
    return packages.has(spec) ? { shortCircuit: true, url: packages.get(spec) } : next(spec, ctx);
  },
});
