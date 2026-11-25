import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// Extension pages may only load files bundled inside the extension.
// connect-src 'none' makes the browser itself block any network request from the UI.
// (Next step: the background will need connect-src for RPC; the UI pages should keep 'none'.)
const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "object-src 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'none'",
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
    // Chrome supports modulepreload natively; the polyfill would add a fetch() call.
    build: { modulePreload: { polyfill: false } },
  }),
  manifest: ({ mode }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['storage'],
    action: { default_title: 'Demo Wallet' },
    ...(mode === 'production'
      ? { content_security_policy: { extension_pages: PROD_CSP } }
      : {}),
  }),
});
