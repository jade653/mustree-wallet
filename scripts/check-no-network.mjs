// Fails if any UI page could make an outgoing network request.
// Only the background service worker (the wallet) may talk to RPC nodes.
// Run after `npm run build`:  node scripts/check-no-network.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, '.output', 'chrome-mv3');

/** Background code: the only place allowed to name real hosts (RPC nodes, explorers). */
const isBackgroundSource = (file) =>
  file.startsWith(join(SRC, 'background') + sep) || file === join(SRC, 'entrypoints', 'background.ts');
const BACKGROUND_HOSTS = new Set(['ethereum-sepolia-rpc.publicnode.com', 'sepolia.etherscan.io', '127.0.0.1']);
/** The built service worker. It bundles viem, which makes the RPC requests. */
const BACKGROUND_BUNDLE = join(DIST, 'background.js');
/** Must match wxt.config.ts. */
const EXPECTED_CONNECT_SRC = 'connect-src https: http://127.0.0.1:8545';

/** Reserved names that can never resolve to a real server (RFC 2606 / RFC 6761). */
const isReservedHost = (host) =>
  /(^|\.)(example|invalid|test|localhost)$/.test(host) || /(^|\.)example\.(com|org|net)$/.test(host);

/**
 * URL strings that appear in third-party code but are never requested:
 * - www.w3.org: XML/SVG namespace identifiers
 * - react.dev: links inside React's error messages
 * - tailwindcss.com: license comment at the top of the CSS
 */
const DIST_URL_ALLOWLIST = new Set(['www.w3.org', 'react.dev', 'tailwindcss.com']);

const NETWORK_APIS = [
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bnew\s+WebSocket\b/,
  /\bEventSource\b/,
  /\bsendBeacon\b/,
  /\bimportScripts\b/,
  /\bRTCPeerConnection\b/,
];
const REMOTE_REFS = [
  /(?:src|href)\s*=\s*["']\s*(?:https?:)?\/\//i,
  /url\(\s*["']?\s*(?:https?:)?\/\//i,
  /@import\s+(?:url\()?\s*["']?\s*(?:https?:)?\/\//i,
];
const URL_RE = /https?:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const problems = [];
const report = (file, message) => problems.push(`${relative(ROOT, file)}: ${message}`);

// 1) Source: no network APIs anywhere (the background reaches RPC only through viem),
//    and every URL uses a reserved name, except the known RPC/explorer hosts in background code.
for (const file of walk(SRC).filter((f) => ['.ts', '.tsx', '.html', '.css'].includes(extname(f)))) {
  const text = readFileSync(file, 'utf8');
  for (const re of NETWORK_APIS) if (re.test(text)) report(file, `network API ${re}`);
  for (const re of REMOTE_REFS) if (re.test(text)) report(file, `remote resource ${re}`);
  for (const [, host] of text.matchAll(URL_RE)) {
    const h = host.toLowerCase();
    if (isReservedHost(h)) continue;
    if (isBackgroundSource(file) && BACKGROUND_HOSTS.has(h)) continue;
    report(file, `non-reserved URL host "${host}"`);
  }
}

// 2) Build output: every file except the background bundle is UI and must stay offline.
let distFiles = [];
try {
  distFiles = walk(DIST);
} catch {
  console.error(`Build output not found at ${relative(ROOT, DIST)}. Run "npm run build" first.`);
  process.exit(1);
}
if (!distFiles.includes(BACKGROUND_BUNDLE)) report(BACKGROUND_BUNDLE, 'background bundle not found');
const uiFiles = distFiles.filter(
  (f) => f !== BACKGROUND_BUNDLE && ['.js', '.html', '.css', '.json'].includes(extname(f)),
);
for (const file of uiFiles) {
  const text = readFileSync(file, 'utf8');
  for (const re of NETWORK_APIS) if (re.test(text)) report(file, `network API ${re}`);
  for (const re of REMOTE_REFS) if (re.test(text)) report(file, `remote resource ${re}`);
  // manifest.json names the RPC hosts in its CSP; step 3 checks that value exactly.
  if (file === join(DIST, 'manifest.json')) continue;
  for (const [, host] of text.matchAll(URL_RE)) {
    const h = host.toLowerCase();
    if (!isReservedHost(h) && !DIST_URL_ALLOWLIST.has(h)) report(file, `unexpected URL host "${host}"`);
  }
}
// UI pages must not load the background bundle or anything from it.
const htmlFiles = uiFiles.filter((f) => extname(f) === '.html');
for (const file of htmlFiles) {
  if (/background\.js/.test(readFileSync(file, 'utf8'))) report(file, 'UI page loads background.js');
}

// 3) Manifest: no host access, no injected scripts, connect-src limited to RPC nodes.
const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'));
const manifestFile = join(DIST, 'manifest.json');
if (manifest.host_permissions?.length) report(manifestFile, 'host_permissions must be empty');
if (manifest.content_scripts?.length) report(manifestFile, 'content_scripts must not exist yet');
if (manifest.externally_connectable) report(manifestFile, 'externally_connectable must not exist');
if (manifest.web_accessible_resources?.length) report(manifestFile, 'web_accessible_resources must not exist');
const csp = manifest.content_security_policy?.extension_pages ?? '';
const connectSrc = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('connect-src'));
if (connectSrc !== EXPECTED_CONNECT_SRC) {
  report(manifestFile, `CSP connect-src must be "${EXPECTED_CONNECT_SRC}" (got "${connectSrc ?? ''}")`);
}

if (problems.length) {
  console.error(`✗ ${problems.length} network check problem(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(
  `✓ UI makes no network requests: checked ${uiFiles.length} built UI files and the source tree. ` +
    `Only background.js talks to RPC nodes.`,
);
