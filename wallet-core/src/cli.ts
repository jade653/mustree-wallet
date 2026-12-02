import { existsSync, writeFileSync } from 'node:fs';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { isHash, isHex } from 'viem';
import { createWallet, WalletError } from './wallet.ts';

const ENV_FILE = '.env';

const USAGE = `usage: npm run wallet -- <command>

  init                              create ${ENV_FILE} with a new private key
  address                           show the wallet address
  balance [token]                   native coin balance, or a token's balance
  send <to> <amount>                send native coin        (e.g. send 0xabc... 0.01)
  send-token <token> <to> <amount>  send an ERC-20 token    (e.g. send-token 0xtok... 0xabc... 25)
  status <txHash>                   wait for a transaction and show its result
`;

function fail(message: string): never {
  process.stderr.write(`error: ${message}\n`);
  process.exit(1);
}

function init() {
  if (existsSync(ENV_FILE)) fail(`${ENV_FILE} already exists; not overwriting a key`);
  const key = generatePrivateKey();
  // The key is written to the file only, never printed.
  writeFileSync(
    ENV_FILE,
    `# Sepolia testnet by default. Use your own RPC provider URL for anything serious.\n` +
      `RPC_URL=https://ethereum-sepolia-rpc.publicnode.com\nCHAIN_ID=11155111\nPRIVATE_KEY=${key}\n`,
    { mode: 0o600 },
  );
  process.stdout.write(
    `created ${ENV_FILE}\naddress: ${privateKeyToAccount(key).address}\n` +
      `Back up ${ENV_FILE}: the private key in it is the only copy.\n`,
  );
}

function loadAccount() {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const { PRIVATE_KEY } = process.env;
  if (!PRIVATE_KEY) fail(`PRIVATE_KEY is not set (run "init" to create ${ENV_FILE})`);
  if (!isHex(PRIVATE_KEY) || PRIVATE_KEY.length !== 66) fail('PRIVATE_KEY must be 0x + 64 hex characters');
  return privateKeyToAccount(PRIVATE_KEY);
}

async function openWallet() {
  const account = loadAccount();
  const { RPC_URL, CHAIN_ID } = process.env;
  if (!RPC_URL || !CHAIN_ID) fail('RPC_URL and CHAIN_ID must be set');
  return createWallet({ rpcUrl: RPC_URL, chainId: Number(CHAIN_ID), account });
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const need = (n: number) => {
    if (args.length !== n) fail(`wrong number of arguments\n\n${USAGE}`);
  };
  const out = (line: string) => process.stdout.write(`${line}\n`);

  switch (command) {
    case 'init':
      need(0);
      return init();
    case 'address':
      need(0);
      return out(loadAccount().address); // works offline
    case 'balance': {
      const wallet = await openWallet();
      if (args.length === 0) return out(await wallet.getBalance());
      need(1);
      const { balance, symbol } = await wallet.getTokenBalance(args[0]);
      return out(`${balance} ${symbol}`);
    }
    case 'send':
    case 'send-token': {
      need(command === 'send' ? 2 : 3);
      const wallet = await openWallet();
      const hash =
        command === 'send'
          ? await wallet.sendCoin(args[0], args[1])
          : await wallet.sendToken(args[0], args[1], args[2]);
      out(`sent: ${hash}`);
      const result = await wallet.waitForTx(hash);
      out(`${result.status} in block ${result.blockNumber}, fee ${result.feePaid}`);
      if (result.status !== 'success') process.exit(1);
      return;
    }
    case 'status': {
      need(1);
      if (!isHash(args[0])) fail('not a transaction hash');
      const result = await (await openWallet()).waitForTx(args[0]);
      return out(`${result.status} in block ${result.blockNumber}, fee ${result.feePaid}`);
    }
    default:
      process.stdout.write(USAGE);
      if (command) process.exit(1);
  }
}

main().catch((error: unknown) => {
  if (error instanceof WalletError) fail(`${error.code}: ${error.message}`);
  // viem errors carry a one-line summary in shortMessage.
  const e = error as { shortMessage?: string; message?: string };
  fail(e.shortMessage ?? e.message ?? String(error));
});
