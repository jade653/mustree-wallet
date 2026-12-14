// The HTTP API wallets call. Read-only, public chain data, no accounts or cookies.
//
//   GET /v1/status                                 → { chainId, indexedBlock }
//   GET /v1/addresses/<address>/received?limit=50  → { chainId, indexedBlock, transfers: [...] }
//
// transfers: newest first, { hash, blockNumber, timestamp (unix seconds), from, value (wei) }.
// Any origin may call it (the web wallet and the extension run on other origins).
// Requests are not logged: which addresses a person looks up is theirs.
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { Store } from './store.ts';

export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 100;

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const RECEIVED = /^\/v1\/addresses\/([^/]+)\/received$/;

function send(res: ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(json),
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'x-content-type-options': 'nosniff',
  });
  res.end(res.req.method === 'HEAD' ? undefined : json);
}

export function createApi(store: Store, chainId: number): Server {
  return createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, HEAD',
        'access-control-allow-headers': 'accept',
        'access-control-max-age': '86400',
      });
      res.end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method not allowed' });

    const url = new URL(req.url ?? '/', 'http://indexer');
    if (url.pathname === '/v1/status') {
      return send(res, 200, { chainId, indexedBlock: store.indexedBlock() });
    }
    const match = RECEIVED.exec(url.pathname);
    if (match) {
      const address = match[1]!;
      if (!ADDRESS.test(address)) return send(res, 400, { error: 'bad address' });
      const rawLimit = url.searchParams.get('limit');
      const limit = rawLimit === null ? DEFAULT_LIMIT : Number(rawLimit);
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) return send(res, 400, { error: 'bad limit' });
      const transfers = store.receivedBy(address, limit).map((t) => ({
        hash: t.hash,
        blockNumber: t.blockNumber,
        timestamp: t.timestamp,
        from: t.from,
        value: t.value,
      }));
      return send(res, 200, { chainId, indexedBlock: store.indexedBlock(), transfers });
    }
    return send(res, 404, { error: 'not found' });
  });
}
