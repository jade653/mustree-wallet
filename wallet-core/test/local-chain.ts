// A throwaway local chain (hardhat node) and a test token.
// Shared by the tests and scripts/devchain.ts. Nothing here touches a real network.
import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createPublicClient, createWalletClient, http, type Address, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const require = createRequire(import.meta.url);

/** Hardhat's well-known first test account. Never holds real funds. */
export const FUNDED_KEY: Hex = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
export const LOCAL_CHAIN_ID = 31337;

/** Starts `hardhat node` on 127.0.0.1:<port> and resolves once it answers. */
export async function startLocalChain(port: number): Promise<ChildProcess> {
  // Run hardhat's JS entry with node (not npx or the .bin shim, which is a shell script that
  // Windows cannot spawn) so that kill() reaches the chain process itself on every OS.
  const cli = require.resolve('hardhat/internal/cli/bootstrap.js');
  const node = spawn(
    process.execPath,
    [cli, 'node', '--port', String(port), '--config', 'test/hardhat.config.cjs'],
    { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'ignore' },
  );
  let exited = false;
  node.once('exit', () => {
    exited = true;
  });
  // No retries inside each probe: a refused connection should fail fast and be tried again here.
  const probe = createPublicClient({ transport: http(`http://127.0.0.1:${port}`, { retryCount: 0 }) });
  for (let i = 0; ; i++) {
    if (exited) throw new Error(`local chain exited early (is port ${port} already in use?)`);
    try {
      await probe.getChainId();
      return node;
    } catch {
      if (i > 150) {
        node.kill();
        throw new Error('local chain did not start');
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }
}

/**
 * Compiles and deploys test/TestToken.sol from the funded account, which receives 1000 TST.
 * `noReturn` makes transfer() return nothing, like USDT.
 */
export async function deployTestToken(rpcUrl: string, noReturn: boolean): Promise<Address> {
  const solc = require('solc');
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
  const transport = http(rpcUrl);
  const deployer = createWalletClient({ account: privateKeyToAccount(FUNDED_KEY), transport });
  const hash = await deployer.deployContract({
    abi: contract.abi,
    bytecode: `0x${contract.evm.bytecode.object}`,
    args: [noReturn],
    chain: null,
  });
  const receipt = await createPublicClient({ transport }).waitForTransactionReceipt({ hash });
  return receipt.contractAddress!;
}
