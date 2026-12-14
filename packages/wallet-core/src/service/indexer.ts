/**
 * Asks an indexer (packages/indexer) for the native coin an address received. A plain coin
 * transfer leaves no log, so the RPC node cannot list it; the indexer reads every block instead.
 *
 * The answer is checked field by field before use: it comes from another server, and what it
 * says ends up on screen as amounts and addresses.
 */
import { formatEther, getAddress, isAddress } from 'viem';

export interface ReceivedCoin {
  hash: `0x${string}`;
  blockNumber: number;
  /** Unix ms */
  timestamp: number;
  /** Checksummed. */
  from: string;
  /** Decimal string in coin units, e.g. "1.25". */
  amount: string;
}

const HASH = /^0x[0-9a-fA-F]{64}$/;
const WEI = /^(0|[1-9][0-9]{0,77})$/;
const TIMEOUT_MS = 10_000;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

/** Newest first, at most `limit`. Throws when the indexer cannot be reached or answers wrongly. */
export async function fetchReceivedCoins(
  indexerUrl: string,
  chainId: number,
  address: string,
  limit = 50,
): Promise<ReceivedCoin[]> {
  if (!isAddress(address, { strict: false })) throw new Error('bad address');
  const base = indexerUrl.endsWith('/') ? indexerUrl : `${indexerUrl}/`;
  const url = new URL(`v1/addresses/${address.toLowerCase()}/received?limit=${limit}`, base);

  // AbortSignal.timeout is missing on some React Native versions.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  let body: unknown;
  try {
    const res = await fetch(url.href, { signal: abort.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`indexer answered ${res.status}`);
    body = await res.json();
  } finally {
    clearTimeout(timer);
  }

  if (!isObject(body) || body.chainId !== chainId) throw new Error('indexer is for another chain');
  const { transfers } = body;
  if (!Array.isArray(transfers) || transfers.length > limit) throw new Error('bad indexer answer');
  return transfers.map((t: unknown) => {
    if (
      !isObject(t) ||
      typeof t.hash !== 'string' ||
      !HASH.test(t.hash) ||
      !isCount(t.blockNumber) ||
      !isCount(t.timestamp) ||
      typeof t.from !== 'string' ||
      !isAddress(t.from, { strict: false }) ||
      typeof t.value !== 'string' ||
      !WEI.test(t.value)
    ) {
      throw new Error('bad indexer answer');
    }
    return {
      hash: t.hash.toLowerCase() as `0x${string}`,
      blockNumber: t.blockNumber,
      timestamp: t.timestamp * 1000,
      from: getAddress(t.from),
      amount: formatEther(BigInt(t.value)),
    };
  });
}
