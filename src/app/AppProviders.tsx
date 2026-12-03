import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nProvider } from '@/i18n';
import { createPlatform } from '@/platform';
import { PlatformProvider } from '@/platform/context';
import { HashRouter } from '@/router';
import { WalletProvider } from '@/wallet/context';
import { createMessageWalletClient } from '@/wallet/messages';
import { MockWalletClient } from '@/wallet/mock/MockWalletClient';
import '@/styles/globals.css';

/**
 * Composition root. THIS is where the WalletClient implementation is chosen:
 * - inside the extension: the real wallet in the background service worker;
 * - `npm run build:demo` (mode "demo") or outside the extension: the mock with fake data.
 */
export function mount(element: ReactNode) {
  const platform = createPlatform();
  const send = import.meta.env.MODE === 'demo' ? null : platform.sendToBackground;
  const mock = send ? null : new MockWalletClient(platform.preferenceStore);
  const client = mock ?? createMessageWalletClient(send!);
  const root = document.getElementById('root');
  if (!root) throw new Error('#root is missing');
  createRoot(root).render(
    <StrictMode>
      <PlatformProvider platform={platform}>
        <WalletProvider client={client} dev={mock?.dev ?? null}>
          <I18nProvider>
            <HashRouter>{element}</HashRouter>
          </I18nProvider>
        </WalletProvider>
      </PlatformProvider>
    </StrictMode>,
  );
}
