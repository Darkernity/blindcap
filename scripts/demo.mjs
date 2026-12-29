// BlindCap scripted run. Public test keys only, Stellar Testnet only.
// Use existing, disposable CLI identities. Never put signing material in this
// repo, serve it to the page, or use any account that also holds real assets.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, unlinkSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

process.umask(0o077);
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const mode = process.argv[2] ?? '--run';
const config = resolve(
  process.env.BLINDCAP_TESTNET_CONFIG || join(homedir(), '.config/blindcap-testnet/stellar'),
);
const roles = ['alice', 'agent', 'bob', 'charlie'];
const help = `node scripts/demo.mjs [--run | --verify | --help]
  --run     Send real Stellar Testnet transactions using four existing public test keys.
            alice (admin and owner), agent, bob (B), charlie (C). No mainnet keys.
            Dedicated Stellar CLI directory: ~/.config/blindcap-testnet/stellar
            Set BLINDCAP_TESTNET_CONFIG to use another Testnet-only directory.
            Deposit 1 test XLM plus transaction fees. No withdrawal in this demo.
  --verify  Read the recorded run and check its receipts on Horizon. No keys or signing.
See scripts/DEMO.md for setup. Friendbot: https://friendbot.stellar.org/`;

async function main() {
  if (process.argv.length > 3 || !['--run', '--help', '--verify'].includes(mode)) throw Error(help);
  if (mode === '--help') return console.log(help);
  if (mode === '--verify') return import('./verify-demo.mjs');
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 15) || (major === 23 && minor < 5))
    throw Error('Use Node 22.15+ with module.registerHooks. Tested with Node 26.15.0.');
  console.log('BlindCap | scripted run | Stellar TESTNET only | public test keys only');
  const missing = roles.filter((role) => !existsSync(join(config, 'identity', role + '.toml')));
  if (missing.length)
    throw Error(
      'Missing existing Testnet CLI identities: ' +
        missing.join(', ') +
        '. No keys created and no transaction sent.\n' +
        help,
    );
  const work = mkdtempSync(join(tmpdir(), 'blindcap-demo-'));
  const home = join(work, 'home'),
    out = join(work, 'receipts');
  mkdirSync(home);
  mkdirSync(out);
  const env = {
    ...process.env,
    RESCUE_HOME: home,
    RESCUE_OUT: out,
    HOME: home,
    XDG_CONFIG_HOME: join(home, '.config'),
    XDG_DATA_HOME: join(home, '.local/share'),
    XDG_CACHE_HOME: join(home, '.cache'),
    TMPDIR: work,
  };
  for (const name of Object.keys(env)) if (name.startsWith('STELLAR_')) delete env[name];
  const run = (bin, args) => {
    const cmd = spawnSync(bin, args, { env, cwd: work, stdio: 'inherit' });
    if (cmd.error) throw cmd.error;
    if (cmd.status !== 0) throw Error(bin + ' stopped (' + (cmd.signal ?? cmd.status) + '). See above.');
  };
  const runtime = process.env.BLINDCAP_RUNTIME
    ? resolve(process.env.BLINDCAP_RUNTIME)
    : join(work, 'runtime');
  const loader = join(runtime, 'sdk/sdk-loader.mjs');
  if (!existsSync(loader)) {
    if (existsSync(runtime)) throw Error('Incomplete BLINDCAP_RUNTIME. Use a new path or unset it.');
    console.error('Installing the repository’s pinned SDK in', runtime);
    env.BLINDCAP_RUNTIME = runtime;
    run('bash', [join(root, 'repo/scripts/install-sdk.sh')]);
  }
  if (!readFileSync(loader).equals(readFileSync(join(root, 'repo/scripts/runtime/sdk-loader.mjs'))))
    throw Error('Wrong SDK loader. See repo/scripts/install-sdk.sh.');
  const link = join(home, 'stellar');
  console.error('Local receipts:', out);
  symlinkSync(config, link, 'dir');
  try {
    run(process.execPath, ['--import', loader, join(here, 'flow.mjs')]);
  } finally {
    unlinkSync(link);
    if (existsSync(join(out, 'pending.json')))
      console.error('Check pending.json on Horizon before taking further action. Do not resend blindly.');
  }
}
try {
  await main();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
