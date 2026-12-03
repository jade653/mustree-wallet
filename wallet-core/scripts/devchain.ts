// Starts a throwaway local chain on 127.0.0.1:8545 for trying the extension
// (its "Local chain (8545)" network), and funds your wallet address on it.
//
//   npm run devchain -- <your wallet address>
//
// The test token (TST) is deployed first so it lands at the address the extension expects.
// Ctrl+C stops the chain, and everything on it is gone.
import { createPublicClient, createWalletClient, erc20Abi, getAddress, http, isAddress, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { deployTestToken, FUNDED_KEY, startLocalChain } from '../test/local-chain.ts';

const PORT = 8545;
const RPC = `http://127.0.0.1:${PORT}`;
/** Must match KNOWN_TOKENS in ../../src/background/networks.ts. */
const EXPECTED_TOKEN = '0x5FbDB2315678afecb367f032d93F642f64180aa3';
const ETH_AMOUNT = '10';
const TST_UNITS = 500n * 10n ** 6n; // TST has 6 decimals

const out = (line: string) => process.stdout.write(`${line}\n`);

const target = process.argv[2];
if (!target || !isAddress(target, { strict: false })) {
  process.stderr.write('usage: npm run devchain -- <your wallet address>\n');
  process.exit(1);
}
const to = getAddress(target);

out(`starting local chain on ${RPC} ...`);
const node = await startLocalChain(PORT);
const stop = () => {
  node.kill();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
node.on('exit', () => {
  out('local chain stopped');
  process.exit(1);
});

try {
  const token = await deployTestToken(RPC, false);
  if (getAddress(token) !== EXPECTED_TOKEN) {
    out(`warning: TST landed at ${token}, not ${EXPECTED_TOKEN}; the extension will not show it`);
  }
  const transport = http(RPC);
  const funder = createWalletClient({ account: privateKeyToAccount(FUNDED_KEY), transport });
  const reader = createPublicClient({ transport });
  await reader.waitForTransactionReceipt({
    hash: await funder.sendTransaction({ to, value: parseEther(ETH_AMOUNT), chain: null }),
  });
  await reader.waitForTransactionReceipt({
    hash: await funder.writeContract({
      chain: null,
      address: token,
      abi: erc20Abi,
      functionName: 'transfer',
      args: [to, TST_UNITS],
    }),
  });
  out(`sent ${ETH_AMOUNT} ETH and 500 TST to ${to}`);
  out('In the extension, pick the network "Local chain (8545)". Ctrl+C stops the chain.');
} catch (error) {
  node.kill();
  throw error;
}
