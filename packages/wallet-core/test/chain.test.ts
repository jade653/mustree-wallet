import assert from 'node:assert/strict';
import type { ChildProcess } from 'node:child_process';
import { after, before, test } from 'node:test';
import { createPublicClient, erc20Abi, getAddress, http, type Address } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { createWallet, WalletError } from '../src/chain.ts';
import { deployTestToken, FUNDED_KEY, LOCAL_CHAIN_ID, startLocalChain } from './local-chain.ts';

const PORT = 8599;
const RPC = `http://127.0.0.1:${PORT}`;
const funded = privateKeyToAccount(FUNDED_KEY);
const stranger = privateKeyToAccount(generatePrivateKey()).address;

const publicClient = createPublicClient({ transport: http(RPC) });
let node: ChildProcess;

const deployToken = (noReturn: boolean) => deployTestToken(RPC, noReturn);

const tokenBalance = (token: Address, owner: Address) =>
  publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [owner] });

const open = () => createWallet({ rpcUrl: RPC, chainId: LOCAL_CHAIN_ID, account: funded });

const rejectsWith = (code: string) => (e: unknown) => e instanceof WalletError && e.code === code;

before(async () => {
  node = await startLocalChain(PORT);
});

after(() => {
  node.kill();
});

test('refuses an RPC node on a different chain', async () => {
  await assert.rejects(createWallet({ rpcUrl: RPC, chainId: 1, account: funded }), rejectsWith('WRONG_CHAIN'));
});

test('sends native coin', async () => {
  const wallet = await open();
  const hash = await wallet.sendCoin(stranger, '1.5');
  const result = await wallet.waitForTx(hash);
  assert.equal(result.status, 'success');
  assert.equal(await publicClient.getBalance({ address: stranger }), 1_500_000_000_000_000_000n);
});

test('sends an ERC-20 token, using the token decimals', async () => {
  const token = await deployToken(false);
  const wallet = await open();
  assert.deepEqual(await wallet.getTokenBalance(token), { balance: '1000', symbol: 'TST' });
  const result = await wallet.waitForTx(await wallet.sendToken(token, stranger, '12.5'));
  assert.equal(result.status, 'success');
  assert.equal(await tokenBalance(token, stranger), 12_500_000n);
  assert.equal((await wallet.getTokenBalance(token)).balance, '987.5');
});

test('reads what a token says about itself, and refuses an address that is not a token', async () => {
  const token = await deployToken(false);
  const wallet = await open();
  // TestToken has no name(): it is optional in ERC-20.
  assert.deepEqual(await wallet.getTokenInfo(token.toLowerCase()), {
    address: getAddress(token), // checksummed
    symbol: 'TST',
    name: '',
    decimals: 6,
    balance: '1000',
  });
  await assert.rejects(wallet.getTokenInfo(stranger), rejectsWith('NOT_A_TOKEN'));
  await assert.rejects(wallet.getTokenInfo('0x1234'), rejectsWith('INVALID_ADDRESS'));
});

test('sends a token whose transfer() returns nothing (USDT style)', async () => {
  const token = await deployToken(true);
  const wallet = await open();
  const result = await wallet.waitForTx(await wallet.sendToken(token, stranger, '3'));
  assert.equal(result.status, 'success');
  assert.equal(await tokenBalance(token, stranger), 3_000_000n);
});

test('rejects bad input before anything is sent', async () => {
  const token = await deployToken(false);
  const wallet = await open();
  const nonceBefore = await publicClient.getTransactionCount({ address: funded.address });

  await assert.rejects(wallet.sendCoin('0x1234', '1'), rejectsWith('INVALID_ADDRESS'));
  // Valid hex, wrong EIP-55 checksum (one letter's case flipped).
  const badChecksum = funded.address.replace('f39F', 'f39f');
  await assert.rejects(wallet.sendCoin(badChecksum, '1'), rejectsWith('INVALID_ADDRESS'));
  await assert.rejects(
    wallet.sendCoin('0x0000000000000000000000000000000000000000', '1'),
    rejectsWith('INVALID_ADDRESS'),
  );
  for (const amount of ['0', '-1', 'abc', '1e3', '', '0.0000000000000000001']) {
    await assert.rejects(wallet.sendCoin(stranger, amount), rejectsWith('INVALID_AMOUNT'), amount);
  }
  await assert.rejects(wallet.sendCoin(stranger, '100000000'), rejectsWith('INSUFFICIENT_FUNDS'));
  await assert.rejects(wallet.sendToken(token, stranger, '1000.000001'), rejectsWith('INSUFFICIENT_FUNDS'));
  await assert.rejects(wallet.sendToken(token, stranger, '0.0000001'), rejectsWith('INVALID_AMOUNT'));
  // A plain account is not a token: a transfer to it would "succeed" and move nothing.
  await assert.rejects(wallet.sendToken(stranger, funded.address, '1'), rejectsWith('NOT_A_TOKEN'));

  assert.equal(await publicClient.getTransactionCount({ address: funded.address }), nonceBefore);
});

test('cannot spend the whole balance without leaving room for the fee', async () => {
  const wallet = await open();
  await assert.rejects(wallet.sendCoin(stranger, await wallet.getBalance()), rejectsWith('INSUFFICIENT_FUNDS'));
  await assert.rejects(wallet.quoteCoin(stranger, await wallet.getBalance()), rejectsWith('INSUFFICIENT_FUNDS'));
});

test('quotes a fee without sending anything', async () => {
  const token = await deployToken(false);
  const wallet = await open();
  const nonceBefore = await publicClient.getTransactionCount({ address: funded.address });

  const coin = await wallet.quoteCoin(stranger, '0.1');
  const tokenQuote = await wallet.quoteToken(token, stranger, '5');
  assert.ok(Number(coin.maxFee) > 0, coin.maxFee);
  assert.ok(Number(tokenQuote.maxFee) > Number(coin.maxFee), 'a token transfer needs more gas');
  await assert.rejects(wallet.quoteToken(token, stranger, '1000.000001'), rejectsWith('INSUFFICIENT_FUNDS'));

  assert.equal(await publicClient.getTransactionCount({ address: funded.address }), nonceBefore);
});

test('a token send needs native coin for the fee', async () => {
  const token = await deployToken(false);
  const funder = await open();
  // A fresh account holding tokens but no native coin.
  const empty = privateKeyToAccount(generatePrivateKey());
  await funder.waitForTx(await funder.sendToken(token, empty.address, '10'));
  const wallet = await createWallet({ rpcUrl: RPC, chainId: LOCAL_CHAIN_ID, account: empty });
  await assert.rejects(wallet.quoteToken(token, stranger, '1'), rejectsWith('INSUFFICIENT_FUNDS'));
});

test('checks where a transaction stands without waiting', async () => {
  const wallet = await open();
  const hash = await wallet.sendCoin(stranger, '0.01');
  await wallet.waitForTx(hash);
  const check = await wallet.checkTx(hash);
  assert.equal(check.state, 'done');
  assert.equal(check.state === 'done' && check.status, 'success');

  const nobody = `0x${'ab'.repeat(32)}` as const;
  assert.deepEqual(await wallet.checkTx(nobody), { state: 'unknown' });
});
