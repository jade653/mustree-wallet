// Reads the chain block by block and keeps every successful transaction that sent native coin.
// The node only needs standard eth_ methods (no trace, debug or archive state).
import { createPublicClient, http, type Hash, type PublicClient } from 'viem';
import type { CoinTransfer, Progress, Store } from './store.ts';

export interface SyncOptions {
  rpcUrl: string;
  chainId: number;
  /** Only blocks this deep under the head are read; newer ones wait in case the chain changes. */
  confirmations: number;
  /** Where an empty database starts reading. */
  startBlock: number;
  /** Requests per JSON-RPC batch. The Mustree node refuses more than 100. */
  batchSize: number;
  /** Batches in flight at once. */
  concurrency: number;
}

/** How far back to read again when the chain under the last read block changed. */
const REWIND = 64;

/** The node answered from two different versions of the chain while one range was read. */
class ChainMoved extends Error {}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** The node does not have the method (hardhat lacks eth_getBlockReceipts), or refuses it. */
const isUnsupported = (error: unknown) => [-32601, -32004].includes((error as { code?: number }).code ?? 0);

interface Receipt {
  transactionHash: Hash;
  blockHash: Hash;
  status: 'success' | 'reverted';
}

export class Indexer {
  private readonly store: Store;
  private readonly options: SyncOptions;
  private readonly client: PublicClient;
  /** Whether the node answers eth_getBlockReceipts; null until it was asked. */
  private blockReceipts: boolean | null = null;

  constructor(store: Store, options: SyncOptions) {
    this.store = store;
    this.options = options;
    this.client = createPublicClient({
      transport: http(options.rpcUrl, { batch: { batchSize: options.batchSize, wait: 0 }, retryCount: 5, timeout: 30_000 }),
    });
  }

  /** Refuses a node on another chain, and a database made for another chain. */
  async checkChain(): Promise<void> {
    const actual = await this.client.getChainId();
    if (actual !== this.options.chainId) throw new Error(`RPC node is on chain ${actual}, not ${this.options.chainId}`);
    this.store.claimChain(this.options.chainId);
  }

  /**
   * Reads every block that is deep enough now, then returns. `onCommit` is called after each
   * saved range. Stops early, between ranges, when `signal` is aborted.
   */
  async syncOnce(
    signal?: AbortSignal,
    onCommit?: (indexed: number, head: number) => void,
  ): Promise<{ indexed: number | null; head: number; rewound: number }> {
    const head = Number(await this.client.getBlockNumber({ cacheTime: 0 }));
    const target = head - this.options.confirmations;
    const chunk = this.options.batchSize * this.options.concurrency;
    let progress: Progress = this.store.progress() ?? { next: this.options.startBlock, lastHash: null };
    let rewound = 0;

    while (progress.next <= target && !signal?.aborted) {
      if (progress.lastHash === null && progress.next > 0) {
        progress = { ...progress, lastHash: (await this.client.getBlock({ blockNumber: BigInt(progress.next - 1) })).hash };
      }
      const from = progress.next;
      const to = Math.min(target, from + chunk - 1);
      try {
        const blocks = await Promise.all(
          range(from, to).map((n) => this.client.getBlock({ blockNumber: BigInt(n), includeTransactions: true })),
        );
        if (progress.lastHash !== null && blocks[0]!.parentHash !== progress.lastHash) {
          // A block already read is no longer on the chain: forget the last stretch and read it again.
          const back = Math.max(this.options.startBlock, from - REWIND);
          this.store.rewind(back);
          progress = { next: back, lastHash: null };
          rewound++;
          continue;
        }
        for (let i = 1; i < blocks.length; i++) {
          if (blocks[i]!.parentHash !== blocks[i - 1]!.hash) throw new ChainMoved();
        }
        const transfers = await this.coinTransfers(blocks);
        progress = { next: to + 1, lastHash: blocks.at(-1)!.hash };
        this.store.commit(transfers, progress);
        onCommit?.(to, head);
      } catch (error) {
        if (error instanceof ChainMoved) continue; // read the same range again
        throw error;
      }
    }
    return { indexed: this.store.indexedBlock(), head, rewound };
  }

  /** Transactions that sent coin to an address and did not fail. Contract creations are left out. */
  private async coinTransfers(
    blocks: { hash: Hash; number: bigint | null; timestamp: bigint; transactions: { hash: Hash; from: string; to: string | null; value: bigint; transactionIndex: number | null }[] }[],
  ): Promise<CoinTransfer[]> {
    const candidates = blocks.flatMap((block) =>
      block.transactions.filter((tx) => tx.value > 0n && tx.to !== null).map((tx) => ({ block, tx })),
    );
    // A transaction that reverted moved nothing, so each candidate's receipt is checked.
    const receipts = new Map<string, Receipt>();
    await Promise.all(
      [...new Set(candidates.map(({ block }) => block))].map(async (block) => {
        const txs = candidates.filter((c) => c.block === block).map((c) => c.tx.hash);
        for (const r of await this.receiptsOf(block.hash, txs)) receipts.set(r.transactionHash.toLowerCase(), r);
      }),
    );
    const out: CoinTransfer[] = [];
    candidates.forEach(({ block, tx }) => {
      const receipt = receipts.get(tx.hash.toLowerCase());
      if (!receipt || receipt.blockHash !== block.hash) throw new ChainMoved();
      if (receipt.status !== 'success') return;
      out.push({
        hash: tx.hash,
        blockNumber: Number(block.number),
        txIndex: tx.transactionIndex!,
        timestamp: Number(block.timestamp),
        from: tx.from,
        to: tx.to!,
        value: tx.value.toString(),
      });
    });
    return out;
  }

  /**
   * Receipts of a block, asked for by block: geth keeps the hash lookup only for recent
   * transactions (by default the last 2,350,000 blocks, about 54 days on Mustree) and answers
   * null for older ones, but still serves a block's receipts. A node without
   * eth_getBlockReceipts is asked for each transaction instead.
   */
  private async receiptsOf(blockHash: Hash, txs: Hash[]): Promise<Receipt[]> {
    if (this.blockReceipts !== false) {
      try {
        const list = await this.client.getBlockReceipts({ blockHash });
        this.blockReceipts = true;
        return list;
      } catch (error) {
        if ((error as Error).name === 'BlockNotFoundError') throw new ChainMoved();
        if (this.blockReceipts === true || !isUnsupported(error)) throw error;
        this.blockReceipts = false;
      }
    }
    return Promise.all(txs.map((hash) => this.client.getTransactionReceipt({ hash })));
  }
}
