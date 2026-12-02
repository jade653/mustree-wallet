import {
  createPublicClient,
  createWalletClient,
  defineChain,
  erc20Abi,
  formatEther,
  formatUnits,
  http,
  isAddress,
  parseUnits,
  zeroAddress,
  type Account,
  type Address,
  type Hash,
} from 'viem';

export type WalletErrorCode =
  | 'WRONG_CHAIN'
  | 'INVALID_ADDRESS'
  | 'INVALID_AMOUNT'
  | 'NOT_A_TOKEN'
  | 'INSUFFICIENT_FUNDS';

export class WalletError extends Error {
  constructor(
    public readonly code: WalletErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'WalletError';
  }
}

export interface WalletOptions {
  rpcUrl: string;
  /** The chain we mean to be on. Refuses to start if the RPC node answers with another id. */
  chainId: number;
  /**
   * Whoever signs. Today a local private key (`privateKeyToAccount`); a KMS-backed
   * signer plugs in here later via viem's `toAccount` without touching the rest.
   */
  account: Account;
}

export type TxResult = { status: 'success' | 'reverted'; blockNumber: bigint; feePaid: string };

export type Wallet = Awaited<ReturnType<typeof createWallet>>;

function checkAddress(value: string, what: string): Address {
  // Mixed-case input must pass the EIP-55 checksum; all-lowercase is accepted as is.
  if (!isAddress(value)) throw new WalletError('INVALID_ADDRESS', `${what} is not a valid address`);
  if (value === zeroAddress) throw new WalletError('INVALID_ADDRESS', `${what} is the zero address`);
  return value;
}

function checkAmount(amount: string, decimals: number): bigint {
  let units: bigint;
  try {
    if (!/^\d+(\.\d+)?$/.test(amount)) throw new Error();
    if ((amount.split('.')[1]?.length ?? 0) > decimals) throw new Error();
    units = parseUnits(amount, decimals);
  } catch {
    throw new WalletError('INVALID_AMOUNT', `amount must be a positive decimal with at most ${decimals} decimals`);
  }
  if (units <= 0n) throw new WalletError('INVALID_AMOUNT', 'amount must be greater than zero');
  return units;
}

export async function createWallet({ rpcUrl, chainId, account }: WalletOptions) {
  const transport = http(rpcUrl);
  const actual = await createPublicClient({ transport }).getChainId();
  if (actual !== chainId) {
    throw new WalletError('WRONG_CHAIN', `RPC node is on chain ${actual}, expected ${chainId}`);
  }
  const chain = defineChain({
    id: chainId,
    name: `chain-${chainId}`,
    nativeCurrency: { name: 'Native coin', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  });
  const publicClient = createPublicClient({ chain, transport });
  const walletClient = createWalletClient({ account, chain, transport });

  async function readToken(token: Address) {
    try {
      const [decimals, symbol, balance] = await Promise.all([
        publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'decimals' }),
        publicClient
          .readContract({ address: token, abi: erc20Abi, functionName: 'symbol' })
          .catch(() => '?'),
        publicClient.readContract({
          address: token,
          abi: erc20Abi,
          functionName: 'balanceOf',
          args: [account.address],
        }),
      ]);
      return { decimals, symbol, balance };
    } catch {
      // Also catches a plain account: a transfer "to a token" with no code would
      // succeed on-chain and move nothing.
      throw new WalletError('NOT_A_TOKEN', `${token} does not answer as an ERC-20 token`);
    }
  }

  return {
    address: account.address,
    chainId,

    /** Native coin balance as a decimal string. */
    async getBalance(): Promise<string> {
      return formatEther(await publicClient.getBalance({ address: account.address }));
    },

    async getTokenBalance(token: string): Promise<{ balance: string; symbol: string }> {
      const t = await readToken(checkAddress(token, 'token'));
      return { balance: formatUnits(t.balance, t.decimals), symbol: t.symbol };
    },

    /** Sends the native coin. `amount` is a decimal string in whole coins, e.g. "0.05". */
    async sendCoin(to: string, amount: string): Promise<Hash> {
      const recipient = checkAddress(to, 'recipient');
      const value = checkAmount(amount, 18);
      // Fills in nonce, gas limit and fee (EIP-1559 where the chain supports it).
      const request = await walletClient.prepareTransactionRequest({ to: recipient, value });
      const maxFee = request.gas * (request.maxFeePerGas ?? request.gasPrice ?? 0n);
      const balance = await publicClient.getBalance({ address: account.address });
      if (balance < value + maxFee) {
        throw new WalletError(
          'INSUFFICIENT_FUNDS',
          `balance ${formatEther(balance)} is less than amount + fee (${formatEther(value + maxFee)})`,
        );
      }
      return walletClient.sendTransaction(request);
    },

    /** Sends an ERC-20 token. `amount` is a decimal string in token units, e.g. "12.5". */
    async sendToken(token: string, to: string, amount: string): Promise<Hash> {
      const tokenAddress = checkAddress(token, 'token');
      const recipient = checkAddress(to, 'recipient');
      const t = await readToken(tokenAddress);
      const units = checkAmount(amount, t.decimals);
      if (t.balance < units) {
        throw new WalletError(
          'INSUFFICIENT_FUNDS',
          `token balance ${formatUnits(t.balance, t.decimals)} ${t.symbol} is less than ${amount}`,
        );
      }
      // No simulateContract on purpose: tokens such as USDT return nothing from
      // transfer(), which fails return-value decoding. Gas estimation inside
      // writeContract still rejects a transfer that would revert.
      return walletClient.writeContract({
        address: tokenAddress,
        abi: erc20Abi,
        functionName: 'transfer',
        args: [recipient, units],
      });
    },

    /** Waits until the transaction is in a block. A reverted transaction still costs the fee. */
    async waitForTx(hash: Hash): Promise<TxResult> {
      const r = await publicClient.waitForTransactionReceipt({ hash });
      return {
        status: r.status,
        blockNumber: r.blockNumber,
        feePaid: formatEther(r.gasUsed * r.effectiveGasPrice),
      };
    },
  };
}
