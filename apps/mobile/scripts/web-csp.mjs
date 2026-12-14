// Adds a Content-Security-Policy to the exported web app (dist/index.html).
//
// The encrypted wallet sits in this site's storage, so a script injected into the page could
// read the recovery phrase the next time the wallet is unlocked. The policy lets the page run
// only its own script files and talk only to itself and the built-in RPC nodes.
//
// - GitHub Pages cannot send response headers, so the policy is a <meta> tag. A meta policy
//   cannot carry frame-ancestors; framing is refused in the app instead (FramedNotice.tsx).
// - Only the export gets it. The dev server (`expo start --web`) needs its own connections
//   (reload socket, local chain) and is left alone.
// - The RPC and indexer lists are read from wallet-core, so a new built-in network or indexer
//   cannot be forgotten here. The app has no "add network" screen; if it gets one, connect-src
//   must allow those nodes.
// - style-src needs 'unsafe-inline': react-native-web and expo-font write <style> tags.
//
// Run by `npm run build:web`, after `expo export`. Fails if it cannot place the tag.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { BUILTIN_NETWORKS, KNOWN_INDEXERS, LOCAL_CHAIN } from '../../../packages/wallet-core/src/service/networks.ts';

const file = fileURLToPath(new URL('../dist/index.html', import.meta.url));

const httpsOrigin = (what, href) => {
  const url = new URL(href);
  if (url.protocol !== 'https:') throw new Error(`${what} is not https: ${href}`);
  return url.origin;
};
const rpcOrigins = BUILTIN_NETWORKS.filter((n) => n.chainId !== LOCAL_CHAIN.chainId).map((n) =>
  httpsOrigin(`RPC node of ${n.name}`, n.rpcUrl),
);
const indexerOrigins = Object.entries(KNOWN_INDEXERS)
  .filter(([chainId]) => Number(chainId) !== LOCAL_CHAIN.chainId)
  .map(([chainId, href]) => httpsOrigin(`indexer of chain ${chainId}`, href));
const connectOrigins = [...new Set([...rpcOrigins, ...indexerOrigins])];

const policy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${connectOrigins.join(' ')}`,
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const html = readFileSync(file, 'utf8');
if (html.includes('Content-Security-Policy')) throw new Error('dist/index.html already has a policy');
if (/<script(?![^>]*\bsrc=)/i.test(html)) throw new Error('dist/index.html has an inline script, which the policy would block');

const anchor = '<meta charset="utf-8" />';
if (!html.includes(anchor)) throw new Error(`dist/index.html has no ${anchor} to place the policy after`);
const tag = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`;
writeFileSync(file, html.replace(anchor, `${anchor}\n    ${tag}`));
console.log(`Content-Security-Policy added:\n  ${policy}`);
