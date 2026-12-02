import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { createPublicClient, createWalletClient, erc20Abi, http, type Address } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { createWallet, WalletError } from '../src/wallet.ts';

const PORT = 8599;
const RPC = `http://127.0.0.1:${PORT}`;
const CHAIN_ID = 31337;
// Hardhat's well-known first test account. Never holds real funds.
const FUNDED_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
const funded = privateKeyToAccount(FUNDED_KEY);
const stranger = privateKeyToAccount(generatePrivateKey()).address;

const publicClient = createPublicClient({ transport: http(RPC) });
let node: ChildProcess;

async function deployToken(noReturn: boolean): Promise<Address> {
  const solc = createRequire(import.meta.url)('solc');
  const source = readFileSync(new URL('./TestToken.sol', import.meta.url), 'utf8');
  const output = JSON.parse(
    solc.compile(
      JSON.stringify({
        language: 'Solidity',
        sources: { 'TestToken.sol': { content: source } },
        settings: { outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
      }),
    ),
  );
  const contract = output.contracts['TestToken.sol'].TestToken;
  const deployer = createWalletClient({ account: funded, transport: http(RPC) });
  const hash = await deployer.deployContract({
    abi: contract.abi,
    bytecode: `0x${contract.evm.bytecode.object}`,
    args: [noReturn],
    chain: null,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  return receipt.contractAddress!;
}

const tokenBalance = (token: Address, owner: Address) =>
  publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [owner] });

const open = () => createWallet({ rpcUrl: RPC, chainId: CHAIN_ID, account: funded });

const rejectsWith = (code: string) => (e: unknown) => e instanceof WalletError && e.code === code;

before(async () => {
  // Run hardhat's JS entry with node (not npx or the .bin shim, which is a shell script that
  // Windows cannot spawn) so that kill() reaches the chain process itself on every OS.
  const hardhatCli = createRequire(import.meta.url).resolve('hardhat/internal/cli/bootstrap.js');
  node = spawn(
    process.execPath,
    [hardhatCli, 'node', '--port', String(PORT), '--config', 'test/hardhat.config.cjs'],
    { stdio: 'ignore' },
  );
  for (let i = 0; ; i++) {
    try {
      await publicClient.getChainId();
      break;
    } catch {
      if (i > 150) throw new Error('local chain did not start');
      await new Promise((r) => setTimeout(r, 200));
    }
  }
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
});
