// Fails if the source or the built extension could make an outgoing network request.
// Run after `npm run build`:  node scripts/check-no-network.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, '.output', 'chrome-mv3');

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

// 1) Source: no network APIs, and every URL uses a reserved name.
for (const file of walk(SRC).filter((f) => ['.ts', '.tsx', '.html', '.css'].includes(extname(f)))) {
  const text = readFileSync(file, 'utf8');
  for (const re of NETWORK_APIS) if (re.test(text)) report(file, `network API ${re}`);
  for (const re of REMOTE_REFS) if (re.test(text)) report(file, `remote resource ${re}`);
  for (const [, host] of text.matchAll(URL_RE)) {
    if (!isReservedHost(host.toLowerCase())) report(file, `non-reserved URL host "${host}"`);
  }
}

// 2) Build output.
let distFiles = [];
try {
  distFiles = walk(DIST);
} catch {
  console.error(`Build output not found at ${relative(ROOT, DIST)}. Run "npm run build" first.`);
  process.exit(1);
}
for (const file of distFiles.filter((f) => ['.js', '.html', '.css', '.json'].includes(extname(f)))) {
  const text = readFileSync(file, 'utf8');
  for (const re of NETWORK_APIS) if (re.test(text)) report(file, `network API ${re}`);
  for (const re of REMOTE_REFS) if (re.test(text)) report(file, `remote resource ${re}`);
  for (const [, host] of text.matchAll(URL_RE)) {
    const h = host.toLowerCase();
    if (!isReservedHost(h) && !DIST_URL_ALLOWLIST.has(h)) report(file, `unexpected URL host "${host}"`);
  }
}

// 3) Manifest: no host access, no injected scripts, UI cannot connect anywhere.
const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'));
const manifestFile = join(DIST, 'manifest.json');
if (manifest.host_permissions?.length) report(manifestFile, 'host_permissions must be empty');
if (manifest.content_scripts?.length) report(manifestFile, 'content_scripts must not exist in the UI shell');
if (manifest.externally_connectable) report(manifestFile, 'externally_connectable must not exist');
if (manifest.web_accessible_resources?.length) report(manifestFile, 'web_accessible_resources must not exist');
const csp = manifest.content_security_policy?.extension_pages ?? '';
if (!/connect-src 'none'/.test(csp)) report(manifestFile, `CSP must contain connect-src 'none' (got "${csp}")`);

if (problems.length) {
  console.error(`✖ ${problems.length} network check problem(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`✔ No outgoing network requests: checked ${distFiles.length} built files and the source tree.`);
