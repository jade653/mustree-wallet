// The indexer against a throwaway local chain, read back through the wallet's own client
// (wallet-core's fetchReceivedCoins), so the two always agree on the API.
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createPublicClient, createWalletClient, http, parseEther, type Address, type Hash } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { deployTestToken, FUNDED_KEY, LOCAL_CHAIN_ID, startLocalChain } from '../../wallet-core/test/local-chain.ts';
import { fetchReceivedCoins } from '../../wallet-core/src/service/indexer.ts';
import { createApi } from '../src/api.ts';
import { AlreadyRunning, lockDatabase } from '../src/lock.ts';
import { Store } from '../src/store.ts';
import { Indexer, type SyncOptions } from '../src/sync.ts';

const PORT = 8597;
const RPC = `http://127.0.0.1:${PORT}`;
const OPTIONS: SyncOptions = { rpcUrl: RPC, chainId: LOCAL_CHAIN_ID, confirmations: 0, startBlock: 0, batchSize: 100, concurrency: 4 };

const funded = privateKeyToAccount(FUNDED_KEY);
const newAddress = () => privateKeyToAccount(generatePrivateKey()).address;
const publicClient = createPublicClient({ transport: http(RPC) });
const funder = createWalletClient({ account: funded, transport: http(RPC) });

let node: ChildProcess;
let token: Address;

async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const body = (await res.json()) as { result: T; error?: { message: string } };
  if (body.error) throw new Error(body.error.message);
  return body.result;
}

async function pay(to: Address, ether: string): Promise<Hash> {
  const hash = await funder.sendTransaction({ to, value: parseEther(ether), chain: null });
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}

/** Sends coin in a transaction that reverts. Hardhat mines it and still answers with an error. */
async function payAndRevert(to: Address, ether: string): Promise<void> {
  await assert.rejects(funder.sendTransaction({ to, value: parseEther(ether), chain: null, gas: 100_000n }));
  const block = await publicClient.getBlock({ includeTransactions: true });
  const tx = block.transactions.find((t) => t.to?.toLowerCase() === to.toLowerCase());
  assert.ok(tx, 'the reverted transaction is on the chain');
  assert.equal((await publicClient.getTransactionReceipt({ hash: tx.hash })).status, 'reverted');
}

/** A store, an indexer on it and its API on a free port. */
async function setup(options: Partial<SyncOptions> = {}) {
  const store = new Store(':memory:');
  const indexer = new Indexer(store, { ...OPTIONS, ...options });
  await indexer.checkChain();
  const server = createApi(store, LOCAL_CHAIN_ID);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const close = () => {
    server.close();
    store.close();
  };
  return { store, indexer, url, close };
}

before(async () => {
  node = await startLocalChain(PORT);
  token = await deployTestToken(RPC, false);
});

after(() => {
  node.kill();
});

test('lists coin each address received, newest first, and leaves out what moved nothing', async () => {
  const alice = newAddress();
  const first = await pay(alice, '1.5');
  await pay(alice, '0'); // no value
  await payAndRevert(token, '3'); // the token has no payable function
  const second = await pay(alice, '0.25');

  const { indexer, url, close } = await setup();
  try {
    const { indexed, head } = await indexer.syncOnce();
    assert.equal(indexed, head);

    const received = await fetchReceivedCoins(url, LOCAL_CHAIN_ID, alice);
    assert.deepEqual(
      received.map((r) => [r.hash, r.amount, r.from]),
      [
        [second, '0.25', funded.address],
        [first, '1.5', funded.address],
      ],
    );
    const block = await publicClient.getBlock({ blockHash: (await publicClient.getTransactionReceipt({ hash: second })).blockHash });
    assert.equal(received[0]!.timestamp, Number(block.timestamp) * 1000);
    assert.equal(received[0]!.blockNumber, Number(block.number));

    // The reverted payment went to the token contract and must not be listed for it.
    assert.deepEqual(await fetchReceivedCoins(url, LOCAL_CHAIN_ID, token), []);
    assert.deepEqual(await fetchReceivedCoins(url, LOCAL_CHAIN_ID, newAddress()), []);
    assert.equal((await fetchReceivedCoins(url, LOCAL_CHAIN_ID, alice, 1)).length, 1);
    await assert.rejects(fetchReceivedCoins(url, LOCAL_CHAIN_ID + 1, alice), /another chain/);
  } finally {
    close();
  }
});

test('the API: status, input checks, open to any origin', async () => {
  const { indexer, url, close } = await setup();
  try {
    await indexer.syncOnce();
    const status = await fetch(`${url}/v1/status`);
    assert.equal(status.headers.get('access-control-allow-origin'), '*');
    assert.deepEqual(await status.json(), { chainId: LOCAL_CHAIN_ID, indexedBlock: Number(await publicClient.getBlockNumber()) });

    const statusOf = async (path: string, init?: RequestInit) => (await fetch(`${url}${path}`, init)).status;
    assert.equal(await statusOf(`/v1/addresses/0x1234/received`), 400);
    assert.equal(await statusOf(`/v1/addresses/${funded.address}/received?limit=0`), 400);
    assert.equal(await statusOf(`/v1/addresses/${funded.address}/received?limit=101`), 400);
    assert.equal(await statusOf(`/v1/addresses/${funded.address}/received?limit=1.5`), 400);
    assert.equal(await statusOf(`/v1/addresses/${funded.address}/received?limit=100`), 200);
    assert.equal(await statusOf('/v1/elsewhere'), 404);
    assert.equal(await statusOf('/v1/status', { method: 'POST' }), 405);
    assert.equal(await statusOf('/v1/status', { method: 'OPTIONS' }), 204);
  } finally {
    close();
  }
});

test('waits for confirmations, then follows new blocks from where it stopped', async () => {
  const bob = newAddress();
  const { indexer, store, url, close } = await setup({ confirmations: 3 });
  try {
    await indexer.syncOnce();
    const paid = await pay(bob, '2');
    await indexer.syncOnce();
    assert.deepEqual(await fetchReceivedCoins(url, LOCAL_CHAIN_ID, bob), [], 'not deep enough yet');

    await rpc('hardhat_mine', ['0x3']);
    const before = store.indexedBlock()!;
    const { indexed, head } = await indexer.syncOnce();
    assert.equal(indexed, head - 3);
    assert.ok(indexed! > before);
    assert.deepEqual((await fetchReceivedCoins(url, LOCAL_CHAIN_ID, bob)).map((r) => r.hash), [paid]);
  } finally {
    close();
  }
});

test('forgets transfers from blocks that left the chain', async () => {
  const carol = newAddress();
  const dave = newAddress();
  const { indexer, url, close } = await setup();
  try {
    await indexer.syncOnce();
    const snapshot = await rpc<string>('evm_snapshot');
    await pay(carol, '4');
    await indexer.syncOnce();
    assert.equal((await fetchReceivedCoins(url, LOCAL_CHAIN_ID, carol)).length, 1);

    // Replace those blocks with a longer, different history.
    await rpc('evm_revert', [snapshot]);
    const kept = await pay(dave, '1');
    await rpc('hardhat_mine', ['0x2']);
    const { rewound, indexed, head } = await indexer.syncOnce();
    assert.ok(rewound >= 1);
    assert.equal(indexed, head);
    assert.deepEqual(await fetchReceivedCoins(url, LOCAL_CHAIN_ID, carol), []);
    assert.deepEqual((await fetchReceivedCoins(url, LOCAL_CHAIN_ID, dave)).map((r) => r.hash), [kept]);
  } finally {
    close();
  }
});

test('refuses a node on another chain and a database made for another chain', async () => {
  const store = new Store(':memory:');
  try {
    await assert.rejects(new Indexer(store, { ...OPTIONS, chainId: 7601 }).checkChain(), /chain 31337, not 7601/);
    store.claimChain(1);
    await assert.rejects(new Indexer(store, OPTIONS).checkChain(), /database holds chain 1/);
  } finally {
    store.close();
  }
});

/** A fresh folder for database files, removed afterwards. */
function tempDir(): { dir: string; done: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'mustree-indexer-'));
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('one indexer per database file; a lock left by a process that is gone is taken over', async () => {
  const { dir, done } = tempDir();
  const db = join(dir, 'indexer.sqlite');
  const lockFile = `${db}.lock`;
  try {
    const release = lockDatabase(db);
    assert.throws(() => lockDatabase(db), (e) => e instanceof AlreadyRunning && /another indexer/.test(e.message));
    release();
    lockDatabase(db)();

    // A crashed indexer leaves its lock behind.
    const gone = spawn(process.execPath, ['-e', '']);
    await new Promise((resolve) => gone.once('exit', resolve));
    writeFileSync(lockFile, JSON.stringify({ host: hostname(), pid: gone.pid }));
    const takeOver = lockDatabase(db);
    assert.equal(JSON.parse(readFileSync(lockFile, 'utf8')).pid, process.pid);
    takeOver();

    writeFileSync(lockFile, 'half writ');
    lockDatabase(db)();

    // Another machine's lock cannot be checked, so it is left alone.
    writeFileSync(lockFile, JSON.stringify({ host: 'elsewhere', pid: 1 }));
    assert.throws(() => lockDatabase(db), /belongs to host elsewhere/);
  } finally {
    done();
  }
});

test('a second indexer process on the same database does not start', async () => {
  const { dir, done } = tempDir();
  const start = (port: number) =>
    spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: { ...process.env, RPC_URL: RPC, CHAIN_ID: String(LOCAL_CHAIN_ID), DB_PATH: join(dir, 'indexer.sqlite'), PORT: String(port), CONFIRMATIONS: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  const first = start(8595);
  try {
    await new Promise<void>((resolve, reject) => {
      first.stdout!.on('data', (d) => String(d).includes('API on') && resolve());
      first.once('exit', () => reject(new Error('first indexer exited')));
    });
    const second = start(8596);
    let output = '';
    second.stdout!.on('data', (d) => (output += d));
    const code = await new Promise((resolve) => second.once('exit', resolve));
    assert.equal(code, 1);
    assert.match(output, /not starting: another indexer \(process \d+\)/);
    assert.equal((await fetch('http://127.0.0.1:8595/v1/status')).status, 200, 'the first one keeps running');
  } finally {
    first.kill();
    await new Promise((resolve) => first.once('exit', resolve));
    done();
  }
});

test('while another connection holds the write lock, writes wait and then fail; reads go on', () => {
  const { dir, done } = tempDir();
  const file = join(dir, 'indexer.sqlite');
  const store = new Store(file, 300);
  const other = new DatabaseSync(file);
  const transfer = { hash: `0x${'cd'.repeat(32)}`, blockNumber: 1, txIndex: 0, timestamp: 1, from: funded.address, to: funded.address, value: '1' };
  try {
    other.exec('BEGIN IMMEDIATE'); // like someone editing in the sqlite3 shell
    const started = Date.now();
    assert.throws(() => store.commit([transfer], { next: 2, lastHash: null }), /locked|busy/i);
    assert.ok(Date.now() - started >= 250, 'waited for the lock first');
    assert.deepEqual(store.receivedBy(funded.address, 10), []);
    assert.equal(store.indexedBlock(), null);

    other.exec('ROLLBACK');
    store.commit([transfer], { next: 2, lastHash: null });
    assert.equal(store.receivedBy(funded.address, 10).length, 1);
    assert.equal(store.indexedBlock(), 1);
  } finally {
    other.close();
    store.close();
    done();
  }
});
