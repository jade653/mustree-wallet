import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nProvider } from '@/i18n';
import { createPlatform } from '@/platform';
import { PlatformProvider } from '@/platform/context';
import { HashRouter } from '@/router';
import { WalletProvider } from '@/wallet/context';
import { MockWalletClient } from '@/wallet/mock/MockWalletClient';
import '@/styles/globals.css';

/**
 * Composition root. THIS is where the WalletClient implementation is chosen.
 * Next step: replace `new MockWalletClient(...)` with the background-backed client
 * and pass `dev={null}`.
 */
export function mount(element: ReactNode) {
  const platform = createPlatform();
  const client = new MockWalletClient(platform.preferenceStore);
  const root = document.getElementById('root');
  if (!root) throw new Error('#root is missing');
  createRoot(root).render(
    <StrictMode>
      <PlatformProvider platform={platform}>
        <WalletProvider client={client} dev={client.dev}>
          <I18nProvider>
            <HashRouter>{element}</HashRouter>
          </I18nProvider>
        </WalletProvider>
      </PlatformProvider>
    </StrictMode>,
  );
}
