// The wallet service (src/service) against a local chain: what the extension background
// and, later, the mobile app run.
import assert from 'node:assert/strict';
import type { ChildProcess } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createPublicClient, createWalletClient, erc20Abi, getAddress, http, type Address } from 'viem';
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { generatePrivateKey, mnemonicToAccount, privateKeyToAccount } from 'viem/accounts';
import { WalletService, type WalletServiceDeps } from '../src/service/service.ts';
import type { Store } from '../src/store.ts';
import { WalletError } from '../src/errors.ts';
import { answerWalletRequest, createMessageWalletClient, isWalletRequest } from '../src/messages.ts';
import type { Network, SendDraft } from '../src/types.ts';
import { deployTestToken, FUNDED_KEY, LOCAL_CHAIN_ID, startLocalChain } from './local-chain.ts';

const PORT = 8598;
const RPC = `http://127.0.0.1:${PORT}`;
const PASSWORD = 'correct horse battery';
/** Hardhat's public test phrase; its first account is the funded one. */
const HARDHAT_PHRASE = 'test test test test test test test test test test test junk';

const LOCAL: Network = {
  chainId: LOCAL_CHAIN_ID,
  name: 'Test chain',
  nativeSymbol: 'ETH',
  rpcUrl: RPC,
  explorerUrl: null,
  isTestnet: true,
  isCustom: false,
};
/** Same chain id family, but nothing listens on this port. */
const OFFLINE: Network = { ...LOCAL, chainId: 31338, name: 'Offline', rpcUrl: 'http://127.0.0.1:9' };

const funded = privateKeyToAccount(FUNDED_KEY);
const stranger = privateKeyToAccount(generatePrivateKey()).address;
const publicClient = createPublicClient({ transport: http(RPC) });
const funder = createWalletClient({ account: funded, transport: http(RPC) });

let node: ChildProcess;
let token: Address;

class MemoryStore implements Store {
  readonly data = new Map<string, string>();
  async get<T>(key: string) {
    const raw = this.data.get(key);
    return raw === undefined ? undefined : (JSON.parse(raw) as T);
  }
  async set<T>(key: string, value: T) {
    this.data.set(key, JSON.stringify(value)); // like chrome.storage: JSON values only
  }
  dump() {
    return [...this.data.values()].join('\n');
  }
}

function makeService(
  stores = { local: new MemoryStore(), session: new MemoryStore() },
  clock = { now: 1_000_000 },
  extra: Partial<WalletServiceDeps> = {},
) {
  const service = new WalletService({
    ...extra,
    ...stores,
    defaultLanguage: 'en',
    now: () => clock.now,
    builtinNetworks: [LOCAL, OFFLINE],
    knownTokens: { [LOCAL_CHAIN_ID]: [{ symbol: 'TST', name: 'Test Token', contract: token }] },
    defaultChainId: LOCAL_CHAIN_ID,
  });
  return { service, stores, clock };
}

const rejectsWith = (code: string) => (e: unknown) => e instanceof WalletError && e.code === code;

async function fund(address: Address, eth: bigint, tst: bigint) {
  const sent = await funder.sendTransaction({ to: address, value: eth, chain: null });
  await publicClient.waitForTransactionReceipt({ hash: sent });
  const hash = await funder.writeContract({
    chain: null,
    address: token,
    abi: erc20Abi,
    functionName: 'transfer',
    args: [address, tst],
  });
  await publicClient.waitForTransactionReceipt({ hash });
}

/** Goes through onboarding like the UI does. Returns the phrase the user was shown. */
async function createThroughOnboarding(service: WalletService): Promise<string[]> {
  const draft = await service.createWallet({ password: PASSWORD });
  const challenge = await service.getBackupChallenge(draft.draftId);
  const answers = challenge.questions.map((q) => ({ position: q.position, word: draft.words[q.position - 1]! }));
  assert.equal(await service.verifyBackup(draft.draftId, answers), true);
  await service.completeWalletCreation(draft.draftId);
  return draft.words;
}

before(async () => {
  node = await startLocalChain(PORT);
  token = await deployTestToken(RPC, false);
});

after(() => {
  node.kill();
});

test('creates a wallet: 12 real words, backup check, encrypted on disk', async () => {
  const { service, stores } = makeService();
  assert.deepEqual(await service.getStatus(), { hasWallet: false, locked: true });
  await assert.rejects(service.createWallet({ password: 'short' }), rejectsWith('INVALID_INPUT'));

  const draft = await service.createWallet({ password: PASSWORD });
  assert.equal(draft.words.length, 12);
  assert.equal(draft.isDemo, false);
  // Nothing is saved to disk before the backup is confirmed.
  assert.equal(stores.local.data.size, 0);

  const challenge = await service.getBackupChallenge(draft.draftId);
  assert.equal(challenge.questions.length, 3);
  for (const q of challenge.questions) {
    assert.equal(q.options.length, 3);
    assert.ok(q.options.includes(draft.words[q.position - 1]!));
  }
  const right = challenge.questions.map((q) => ({ position: q.position, word: draft.words[q.position - 1]! }));
  const wrong = right.map((a, i) => (i === 0 ? { ...a, word: 'zzz' } : a));
  assert.equal(await service.verifyBackup(draft.draftId, wrong), false);
  await assert.rejects(service.completeWalletCreation(draft.draftId), rejectsWith('INVALID_INPUT'));
  assert.equal(await service.verifyBackup(draft.draftId, right.slice(1)), false, 'every question must be answered');
  assert.equal(await service.verifyBackup(draft.draftId, right), true);
  await service.completeWalletCreation(draft.draftId);

  assert.deepEqual(await service.getStatus(), { hasWallet: true, locked: false });
  const { selected } = await service.getAccounts();
  assert.equal(selected.address, mnemonicToAccount(draft.words.join(' ')).address);

  const disk = stores.local.dump();
  assert.ok(!disk.includes(draft.words.join(' ')), 'phrase is not on disk in plain text');
  // Any two neighbouring words (single short words could appear in base64 by chance).
  for (let i = 0; i + 1 < draft.words.length; i++) {
    assert.ok(!disk.includes(`${draft.words[i]} ${draft.words[i + 1]}`), `words ${i + 1}-${i + 2} on disk`);
  }
  assert.ok(!disk.includes(PASSWORD), 'password is not on disk');
  assert.ok(!stores.session.dump().includes(draft.words.join(' ')), 'draft phrase is cleared after creation');

  await assert.rejects(service.createWallet({ password: PASSWORD }), rejectsWith('INVALID_INPUT'), 'no overwrite');
  await assert.rejects(
    service.importWallet({ words: HARDHAT_PHRASE.split(' '), password: PASSWORD }),
    rejectsWith('INVALID_INPUT'),
    'no overwrite',
  );
});

test('locks, unlocks, auto-locks, and survives a service worker restart', async () => {
  const { service, stores, clock } = makeService();
  const words = await createThroughOnboarding(service);
  const accountId = (await service.getAccounts()).selected.id;

  await service.lock();
  assert.equal((await service.getStatus()).locked, true);
  await assert.rejects(service.getPortfolio(accountId, LOCAL_CHAIN_ID), rejectsWith('LOCKED'));
  await assert.rejects(service.unlock('wrong password'), rejectsWith('WRONG_PASSWORD'));
  await service.unlock(PASSWORD);
  assert.equal((await service.getStatus()).locked, false);

  // A new service on the same storage = the service worker was stopped and started again.
  const restarted = makeService(stores, clock).service;
  assert.equal((await restarted.getStatus()).locked, false);

  // Auto-lock (default 15 minutes) counts from the last use.
  clock.now += 14 * 60_000;
  await restarted.getAccounts();
  clock.now += 14 * 60_000;
  assert.equal((await restarted.getStatus()).locked, false);
  clock.now += 2 * 60_000;
  assert.equal((await restarted.getStatus()).locked, true);
  await assert.rejects(restarted.getAccounts(), rejectsWith('LOCKED'));

  await restarted.unlock(PASSWORD);
  await assert.rejects(restarted.revealRecoveryPhrase('nope nope'), rejectsWith('WRONG_PASSWORD'));
  assert.deepEqual((await restarted.revealRecoveryPhrase(PASSWORD)).words, words);
});

test('shows balances and sends coin and token from the derived account', async () => {
  const { service } = makeService();
  await createThroughOnboarding(service);
  const { selected: account } = await service.getAccounts();
  await fund(account.address as Address, 5n * 10n ** 18n, 100_000_000n);

  const portfolio = await service.getPortfolio(account.id, LOCAL_CHAIN_ID);
  assert.equal(portfolio.nativeBalance, '5');
  assert.deepEqual(
    portfolio.tokens.map((t) => [t.id, t.symbol, t.balance]),
    [
      ['native', 'ETH', '5'],
      [token.toLowerCase(), 'TST', '100'],
    ],
  );

  const coin: SendDraft = { accountId: account.id, chainId: LOCAL_CHAIN_ID, tokenId: 'native', to: stranger, amount: '1.25' };
  const nonceBefore = await publicClient.getTransactionCount({ address: account.address as Address });
  const review = await service.reviewSend(coin);
  assert.deepEqual(review.action, { type: 'nativeTransfer', amount: '1.25', symbol: 'ETH' });
  assert.ok(Number(review.fee?.amount) > 0);
  assert.equal(review.counterparty?.firstInteraction, true);
  assert.equal(await publicClient.getTransactionCount({ address: account.address as Address }), nonceBefore);

  const { txId, hash } = await service.submitSend(coin);
  assert.deepEqual(await service.getTransactionStatus(txId), { hash, state: 'success' });
  assert.equal((await publicClient.getTransactionReceipt({ hash })).status, 'success');
  assert.equal(await publicClient.getBalance({ address: stranger }), 1_250_000_000_000_000_000n);
  assert.equal((await service.reviewSend(coin)).counterparty?.firstInteraction, false);

  const tokenSend: SendDraft = { ...coin, tokenId: token.toLowerCase(), amount: '25.5' };
  assert.equal((await service.reviewSend(tokenSend)).action.type, 'tokenTransfer');
  const sent = await service.submitSend(tokenSend);
  assert.equal((await service.getTransactionStatus(sent.txId)).state, 'success');
  const after = await service.getPortfolio(account.id, LOCAL_CHAIN_ID);
  assert.equal(after.tokens.find((t) => t.symbol === 'TST')?.balance, '74.5');

  // Sends carry this test's fake clock and receives the block time, so check each kind on its own.
  const { items: activity, receivedUnavailable } = await service.getActivity(account.id, LOCAL_CHAIN_ID);
  assert.equal(receivedUnavailable, false);
  const row = (a: (typeof activity)[number]) => [a.kind, a.status, a.amount, a.symbol, a.counterparty];
  assert.deepEqual(
    activity.filter((a) => a.kind === 'send').map(row),
    [
      ['send', 'confirmed', '25.5', 'TST', stranger],
      ['send', 'confirmed', '1.25', 'ETH', stranger],
    ],
  );
  // The TST funding, read from the node's Transfer logs. The ETH funding is not listed: this
  // chain has no indexer (see the next test).
  const received = activity.filter((a) => a.kind === 'receive');
  assert.deepEqual(received.map(row), [['receive', 'confirmed', '100', 'TST', funded.address]]);
  assert.match(received[0]!.hash ?? '', /^0x[0-9a-f]{64}$/);
  assert.equal(activity.find((a) => a.amount === '25.5')!.hash, sent.hash);
});

test('lists coin received from the chain indexer, and says when it cannot be read', async () => {
  // A stand-in indexer. packages/indexer tests the real one against this same client.
  let answer: unknown = null;
  let requested = '';
  const server = createServer((req, res) => {
    requested = req.url ?? '';
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(answer));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const indexerUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const { service } = makeService(undefined, undefined, { indexers: { [LOCAL_CHAIN_ID]: indexerUrl } });
    await createThroughOnboarding(service);
    const { selected: account } = await service.getAccounts();
    await fund(account.address as Address, 10n ** 18n, 1_000_000n);
    await service.submitSend({ accountId: account.id, chainId: LOCAL_CHAIN_ID, tokenId: 'native', to: stranger, amount: '0.1' });

    const hash = `0x${'ab'.repeat(32)}`;
    const transfer = { hash, blockNumber: 7, timestamp: 1_700_000_000, from: funded.address.toLowerCase(), value: '1250000000000000000' };
    answer = { chainId: LOCAL_CHAIN_ID, indexedBlock: 9, transfers: [transfer] };
    const kinds = (items: { kind: string; symbol: string | null }[]) => items.map((i) => `${i.kind} ${i.symbol}`).sort();
    const coinsOf = (items: { id: string }[]) => items.filter((i) => i.id.endsWith(':coin'));

    const list = await service.getActivity(account.id, LOCAL_CHAIN_ID);
    assert.equal(requested, `/v1/addresses/${account.address.toLowerCase()}/received?limit=50`);
    assert.equal(list.receivedUnavailable, false);
    assert.deepEqual(kinds(list.items), ['receive ETH', 'receive TST', 'send ETH']);
    assert.deepEqual(coinsOf(list.items), [
      {
        id: `${LOCAL_CHAIN_ID}:${hash}:coin`,
        kind: 'receive',
        status: 'confirmed',
        timestamp: 1_700_000_000_000,
        amount: '1.25',
        symbol: 'ETH',
        counterparty: funded.address,
        hash,
      },
    ]);

    // Anything off in the answer drops all of it and shows the notice; the rest stays.
    for (const bad of [
      { ...(answer as object), chainId: 1 },
      { chainId: LOCAL_CHAIN_ID, transfers: [{ ...transfer, value: '1.5' }] },
      { chainId: LOCAL_CHAIN_ID, transfers: [{ ...transfer, value: '-1' }] },
      { chainId: LOCAL_CHAIN_ID, transfers: [{ ...transfer, from: 'someone' }] },
      { chainId: LOCAL_CHAIN_ID, transfers: [{ ...transfer, hash: '0x12' }] },
      { chainId: LOCAL_CHAIN_ID, transfers: [{ ...transfer, timestamp: -1 }] },
      { chainId: LOCAL_CHAIN_ID, transfers: Array.from({ length: 51 }, () => transfer) },
      { chainId: LOCAL_CHAIN_ID },
      'hello',
    ]) {
      answer = bad;
      const result = await service.getActivity(account.id, LOCAL_CHAIN_ID);
      assert.equal(result.receivedUnavailable, true, JSON.stringify(bad).slice(0, 80));
      assert.deepEqual(kinds(result.items), ['receive TST', 'send ETH']);
    }

    // Indexer gone.
    server.close();
    server.closeAllConnections();
    const offline = await service.getActivity(account.id, LOCAL_CHAIN_ID);
    assert.equal(offline.receivedUnavailable, true);
    assert.deepEqual(kinds(offline.items), ['receive TST', 'send ETH']);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test('adds a token by contract address, sends it, and removes it from the list', async () => {
  // No built-in tokens here: the token is only known once the user adds it.
  const stores = { local: new MemoryStore(), session: new MemoryStore() };
  const service = new WalletService({
    ...stores,
    defaultLanguage: 'en',
    builtinNetworks: [LOCAL, OFFLINE],
    knownTokens: {},
    defaultChainId: LOCAL_CHAIN_ID,
  });
  await createThroughOnboarding(service);
  const { selected: account } = await service.getAccounts();
  await fund(account.address as Address, 10n ** 18n, 40_000_000n);
  const draft: SendDraft = { accountId: account.id, chainId: LOCAL_CHAIN_ID, tokenId: token.toLowerCase(), to: stranger, amount: '1' };

  await assert.rejects(service.reviewSend(draft), rejectsWith('NOT_FOUND'), 'not in the list yet');
  await assert.rejects(service.lookupToken(account.id, LOCAL_CHAIN_ID, stranger), rejectsWith('NOT_A_TOKEN'));
  await assert.rejects(service.addToken(LOCAL_CHAIN_ID, stranger), rejectsWith('NOT_A_TOKEN'));
  await assert.rejects(service.lookupToken(account.id, LOCAL_CHAIN_ID, '0x1234'), rejectsWith('INVALID_INPUT'));
  await assert.rejects(service.lookupToken(account.id, OFFLINE.chainId, token), rejectsWith('NETWORK_UNAVAILABLE'));

  const info = await service.lookupToken(account.id, LOCAL_CHAIN_ID, token.toLowerCase());
  assert.deepEqual(info, { contract: getAddress(token), symbol: 'TST', name: 'TST', decimals: 6, balance: '40' });
  assert.deepEqual(await service.getCustomTokens(LOCAL_CHAIN_ID), [], 'looking up does not add');

  await service.addToken(LOCAL_CHAIN_ID, token.toLowerCase());
  await assert.rejects(service.addToken(LOCAL_CHAIN_ID, token), rejectsWith('ALREADY_ADDED'));
  await assert.rejects(service.lookupToken(account.id, LOCAL_CHAIN_ID, token), rejectsWith('ALREADY_ADDED'));
  assert.deepEqual(await service.getCustomTokens(LOCAL_CHAIN_ID), [{ symbol: 'TST', name: 'TST', contract: getAddress(token) }]);
  assert.deepEqual(await service.getCustomTokens(OFFLINE.chainId), [], 'only on the network it was added to');

  const portfolio = await service.getPortfolio(account.id, LOCAL_CHAIN_ID);
  assert.deepEqual(
    portfolio.tokens.map((t) => [t.symbol, t.balance, t.isCustom]),
    [
      ['ETH', '1', false],
      ['TST', '40', true],
    ],
  );

  const { txId } = await service.submitSend(draft);
  assert.equal((await service.getTransactionStatus(txId)).state, 'success');
  assert.equal(await publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [stranger] }) > 0n, true);

  await service.removeToken(LOCAL_CHAIN_ID, token);
  assert.deepEqual(await service.getCustomTokens(LOCAL_CHAIN_ID), []);
  assert.deepEqual((await service.getPortfolio(account.id, LOCAL_CHAIN_ID)).tokens.map((t) => t.symbol), ['ETH']);
  await assert.rejects(service.removeToken(LOCAL_CHAIN_ID, token), rejectsWith('NOT_FOUND'));
});

test('a built-in token cannot be added again or removed', async () => {
  const { service } = makeService();
  await createThroughOnboarding(service);
  await assert.rejects(service.addToken(LOCAL_CHAIN_ID, token.toLowerCase()), rejectsWith('ALREADY_ADDED'));
  await assert.rejects(service.removeToken(LOCAL_CHAIN_ID, token), rejectsWith('NOT_FOUND'));
  assert.deepEqual(await service.getCustomTokens(LOCAL_CHAIN_ID), []);
});

test('a token added by hand and built in later is listed once, as built-in', async () => {
  const stores = { local: new MemoryStore(), session: new MemoryStore() };
  const before = new WalletService({
    ...stores,
    defaultLanguage: 'en',
    builtinNetworks: [LOCAL, OFFLINE],
    knownTokens: {},
    defaultChainId: LOCAL_CHAIN_ID,
  });
  await createThroughOnboarding(before);
  await before.addToken(LOCAL_CHAIN_ID, token);

  // A later version ships the same token built in; the saved state still has the hand-added copy.
  const { service } = makeService(stores);
  await service.unlock(PASSWORD);
  const { selected: account } = await service.getAccounts();
  assert.deepEqual(
    (await service.getPortfolio(account.id, LOCAL_CHAIN_ID)).tokens.map((t) => [t.symbol, t.isCustom]),
    [
      ['ETH', false],
      ['TST', false],
    ],
  );
  assert.deepEqual(await service.getCustomTokens(LOCAL_CHAIN_ID), []);
  await assert.rejects(service.removeToken(LOCAL_CHAIN_ID, token), rejectsWith('NOT_FOUND'));
});

test('logs out: deletes the wallet here, keeps settings, the phrase brings it back', async () => {
  const { service, stores } = makeService();
  const words = await createThroughOnboarding(service);
  const { selected } = await service.getAccounts();

  await service.updateSettings({ language: 'ko' });
  await assert.rejects(service.resetWallet('wrong password'), rejectsWith('WRONG_PASSWORD'));
  assert.equal((await service.getStatus()).hasWallet, true);
  await service.resetWallet(PASSWORD);
  assert.deepEqual(await service.getStatus(), { hasWallet: false, locked: true });
  assert.doesNotMatch(stores.local.dump(), /"vault":\{/, 'no vault left on disk');
  assert.equal((await service.getSettings()).language, 'ko', 'settings are kept');
  await assert.rejects(service.getAccounts(), rejectsWith('NOT_FOUND'));

  // The recovery phrase brings the same account back.
  await service.importWallet({ words, password: PASSWORD });
  assert.equal((await service.getAccounts()).selected.address, selected.address);
});

test('rejects bad sends with the UI error codes, before signing', async () => {
  const { service } = makeService();
  await createThroughOnboarding(service);
  const { selected: account } = await service.getAccounts();
  await fund(account.address as Address, 10n ** 18n, 1_000_000n);
  const base: SendDraft = { accountId: account.id, chainId: LOCAL_CHAIN_ID, tokenId: 'native', to: stranger, amount: '0.1' };

  await assert.rejects(service.reviewSend({ ...base, to: '0x1234' }), rejectsWith('INVALID_INPUT'));
  await assert.rejects(service.reviewSend({ ...base, amount: '0' }), rejectsWith('INVALID_INPUT'));
  await assert.rejects(service.reviewSend({ ...base, amount: '1' }), rejectsWith('INSUFFICIENT_FUNDS'), 'no room for the fee');
  await assert.rejects(
    service.submitSend({ ...base, tokenId: token.toLowerCase(), amount: '2' }),
    rejectsWith('INSUFFICIENT_FUNDS'),
  );
  await assert.rejects(service.reviewSend({ ...base, tokenId: stranger }), rejectsWith('NOT_FOUND'), 'unknown token');
  await assert.rejects(service.reviewSend({ ...base, chainId: 999 }), rejectsWith('NOT_FOUND'));
  await assert.rejects(service.getPortfolio(account.id, OFFLINE.chainId), rejectsWith('NETWORK_UNAVAILABLE'));
  assert.equal(await publicClient.getTransactionCount({ address: account.address as Address }), 0);
});

test('imports a recovery phrase, and refuses one with a bad checksum', async () => {
  const { service } = makeService();
  const bad = Array(12).fill('abandon'); // real words, wrong checksum
  await assert.rejects(service.importWallet({ words: bad, password: PASSWORD }), rejectsWith('INVALID_INPUT'));
  await assert.rejects(
    service.importWallet({ words: HARDHAT_PHRASE.split(' '), password: 'short' }),
    rejectsWith('INVALID_INPUT'),
  );
  assert.equal((await service.getStatus()).hasWallet, false);

  await service.importWallet({ words: HARDHAT_PHRASE.toUpperCase().split(' '), password: PASSWORD });
  const { selected } = await service.getAccounts();
  assert.equal(selected.address, funded.address);
});

test('adds the next accounts of the phrase, in MetaMask order, and signs with them', async () => {
  const { service } = makeService();
  await service.importWallet({ words: HARDHAT_PHRASE.split(' '), password: PASSWORD });

  const second = await service.addAccount();
  assert.equal(second.index, 2);
  assert.equal(second.address, mnemonicToAccount(HARDHAT_PHRASE, { addressIndex: 1 }).address);
  const third = await service.addAccount();
  assert.equal(third.address, mnemonicToAccount(HARDHAT_PHRASE, { addressIndex: 2 }).address);
  const { accounts, selected } = await service.getAccounts();
  assert.deepEqual(accounts.map((a) => a.index), [1, 2, 3]);
  assert.equal(selected.id, third.id); // the new account is selected

  // hardhat funds the phrase's first 20 addresses, so account 2 can pay: signing uses its own key.
  const draft: SendDraft = { accountId: second.id, chainId: LOCAL_CHAIN_ID, tokenId: 'native', to: stranger, amount: '0.01' };
  const { hash } = await service.submitSend(draft);
  const sent = await publicClient.waitForTransactionReceipt({ hash });
  assert.equal(getAddress(sent.from), second.address);

  await service.lock();
  await assert.rejects(service.addAccount(), rejectsWith('LOCKED'));
  await assert.rejects(service.discoverAccounts(), rejectsWith('LOCKED'));
});

test('finds the accounts a phrase already used, stops at the first unused one', async () => {
  const phrase = generateMnemonic(wordlist);
  const address = (n: number) => mnemonicToAccount(phrase, { addressIndex: n - 1 }).address;
  // Account 2 holds coin, account 3 only a token, account 4 nothing, account 5 coin (after the gap).
  await publicClient.waitForTransactionReceipt({ hash: await funder.sendTransaction({ to: address(2), value: 10n ** 15n, chain: null }) });
  await publicClient.waitForTransactionReceipt({
    hash: await funder.writeContract({ chain: null, address: token, abi: erc20Abi, functionName: 'transfer', args: [address(3), 5n] }),
  });
  await publicClient.waitForTransactionReceipt({ hash: await funder.sendTransaction({ to: address(5), value: 10n ** 15n, chain: null }) });

  const { service } = makeService(undefined, undefined, { discoveryChainIds: [LOCAL_CHAIN_ID] });
  await service.importWallet({ words: phrase.split(' '), password: PASSWORD });
  const found = await service.discoverAccounts();
  assert.deepEqual(found.added.map((a) => [a.index, a.address]), [[2, address(2)], [3, address(3)]]);
  assert.equal(found.complete, true);
  const { accounts, selected } = await service.getAccounts();
  assert.deepEqual(accounts.map((a) => a.index), [1, 2, 3]);
  assert.equal(selected.index, 1); // discovery does not switch accounts

  // Nothing new the second time; "add account" still reaches the unused account 4.
  assert.deepEqual(await service.discoverAccounts(), { added: [], complete: true });
  assert.equal((await service.addAccount()).address, address(4));

  // A network that cannot be reached does not hide what the others show, but the result
  // says it may be missing accounts.
  const partial = makeService(undefined, undefined, { discoveryChainIds: [LOCAL_CHAIN_ID, OFFLINE.chainId] }).service;
  await partial.importWallet({ words: phrase.split(' '), password: PASSWORD });
  const result = await partial.discoverAccounts();
  assert.deepEqual(result.added.map((a) => a.index), [2, 3]);
  assert.equal(result.complete, false);
});

test('the message layer carries values and error codes, and nothing else', async () => {
  const { service } = makeService();
  const client = createMessageWalletClient(async (request) => {
    // What chrome.runtime messaging does to values: JSON round trip.
    const received = JSON.parse(JSON.stringify(request));
    assert.ok(isWalletRequest(received));
    return JSON.parse(JSON.stringify(await answerWalletRequest(service, received)));
  });

  assert.deepEqual(await client.getStatus(), { hasWallet: false, locked: true });
  await assert.rejects(client.unlock(PASSWORD), rejectsWith('NOT_FOUND'));
  await createThroughOnboarding(service);
  await client.lock();
  await assert.rejects(client.unlock('wrong password'), rejectsWith('WRONG_PASSWORD'));
  await client.unlock(PASSWORD);
  assert.equal((await client.getAccounts()).accounts.length, 1);

  for (const method of ['constructor', '__proto__', 'toString', 'readLocal', 'requireUnlocked']) {
    assert.equal(isWalletRequest({ type: 'wallet-call', method, args: [] }), false, method);
  }
  assert.equal(isWalletRequest({ type: 'wallet-call', method: 'getStatus' }), false, 'args required');

  // An older background ignores methods it does not know: chrome then resolves with undefined.
  const outdated = createMessageWalletClient(async () => undefined);
  await assert.rejects(outdated.getCustomTokens(LOCAL_CHAIN_ID), rejectsWith('BACKGROUND_UNAVAILABLE'));
});
