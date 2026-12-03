import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// Extension pages may only load files bundled inside the extension.
// MV3 has one CSP for every extension page, the background service worker included, so
// connect-src must allow the RPC nodes the background calls: any HTTPS node (users can add
// networks) and the local dev chain. The UI pages still make no requests: lint forbids
// network APIs in src/, and scripts/check-no-network.mjs checks the built UI files.
const CONNECT_SRC ="connect-src https: http://127.0.0.1:8545";

const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "object-src 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  CONNECT_SRC,
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export default defineConfig({
  srcDir: 'src',
  // Explicit imports only: lint can then forbid extension APIs outside src/platform.
  imports: false,
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
    // wallet-core (imported from ../wallet-core/src) must use this package's viem, not its own copy.
    resolve: { dedupe: ['viem'] },
    // Chrome supports modulepreload natively; the polyfill would add a fetch() call.
    build: { modulePreload: { polyfill: false } },
  }),
  manifest: ({ mode }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['storage'],
    action: { default_title: 'Demo Wallet' },
    // Every build gets the CSP (mode "demo" too); only `wxt` dev mode needs it off for hot reload.
    ...(mode !== 'development'
      ? { content_security_policy: { extension_pages: PROD_CSP } }
      : {}),
  }),
});
