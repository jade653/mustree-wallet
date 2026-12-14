// Starts the indexer: the HTTP API, and the chain reader that keeps the database current.
// Settings come from the environment (or a .env file in the working folder); see README.md.
import { existsSync } from 'node:fs';
import { createApi } from './api.ts';
import { AlreadyRunning, lockDatabase } from './lock.ts';
import { Store } from './store.ts';
import { Indexer } from './sync.ts';

if (existsSync('.env')) process.loadEnvFile('.env');

function setting(name: string, fallback: string): string {
  return process.env[name]?.trim() || fallback;
}

function wholeNumber(name: string, fallback: number, min = 0): number {
  const raw = setting(name, String(fallback));
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) throw new Error(`${name} must be a whole number >= ${min} (got "${raw}")`);
  return value;
}

const config = {
  rpcUrl: setting('RPC_URL', 'https://block.mustree.kr'),
  chainId: wholeNumber('CHAIN_ID', 7601, 1),
  dbPath: setting('DB_PATH', 'data/indexer.sqlite'),
  host: setting('HOST', '127.0.0.1'),
  port: wholeNumber('PORT', 8580, 1),
  confirmations: wholeNumber('CONFIRMATIONS', 5),
  startBlock: wholeNumber('START_BLOCK', 0),
  batchSize: wholeNumber('BATCH_SIZE', 100, 1),
  concurrency: wholeNumber('CONCURRENCY', 4, 1),
  pollMs: wholeNumber('POLL_MS', 2000, 100),
};

const log = (line: string) => process.stdout.write(`${new Date().toISOString()} ${line}\n`);

let unlock: () => void;
try {
  unlock = lockDatabase(config.dbPath);
} catch (error) {
  if (!(error instanceof AlreadyRunning)) throw error;
  log(`not starting: ${error.message}`);
  process.exit(1);
}
process.on('exit', () => unlock()); // also when startup fails below

const store = new Store(config.dbPath);
const indexer = new Indexer(store, config);
await indexer.checkChain();

const server = createApi(store, config.chainId);
await new Promise<void>((resolve, reject) => {
  server.once('error', reject);
  server.listen(config.port, config.host, resolve);
});
log(`chain ${config.chainId} via ${config.rpcUrl}; API on http://${config.host}:${config.port}; database ${config.dbPath}`);

const stop = new AbortController();
let wake: (() => void) | null = null;
const shutdown = () => {
  if (stop.signal.aborted) return;
  log('stopping');
  stop.abort();
  wake?.();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    wake = () => {
      clearTimeout(timer);
      resolve();
    };
  });

let lastLog = 0;
let caughtUp = false;
while (!stop.signal.aborted) {
  try {
    const { indexed, head, rewound } = await indexer.syncOnce(stop.signal, (block, top) => {
      if (Date.now() - lastLog < 10_000) return;
      lastLog = Date.now();
      log(`read up to block ${block} of ${top} (${(((block + 1) / (top + 1)) * 100).toFixed(1)}%)`);
    });
    if (rewound > 0) log(`chain changed under the last read blocks; read them again (${rewound}x)`);
    if (!caughtUp && indexed !== null && indexed >= head - config.confirmations) {
      caughtUp = true;
      log(`caught up at block ${indexed}; following new blocks`);
    }
    await pause(config.pollMs);
  } catch (error) {
    log(`read failed, retrying in 10 s: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`);
    await pause(10_000);
  }
}

await new Promise<void>((resolve) => server.close(() => resolve()));
store.close();
unlock();
log('stopped');
