import { AUTO_LOCK_OPTIONS, type AutoLockMinutes, type Language } from '@mustree/wallet-core';
import { useState } from 'react';

import { useErrorText, useI18n } from '../i18n';
import { accountName, shortAddress } from '../lib/format';
import { useWalletData } from '../wallet/WalletData';
import { PlusIcon } from './icons';
import { PickerSheet, SheetAction } from './Sheet';
import { useToast } from './Toast';

export type WalletSheetKind = 'network' | 'account' | 'autoLock' | 'language' | null;

/** The pickers shared by home and settings. Not in Figma; they reuse the option style. */
export function WalletSheets({ open, onClose }: { open: WalletSheetKind; onClose: () => void }) {
  const { t, language, setLanguage } = useI18n();
  const { accounts, account, networks, network, settings, selectAccount, addAccount, selectNetwork, updateSettings } = useWalletData();
  const toast = useToast();
  const errorText = useErrorText();
  const [adding, setAdding] = useState(false);

  const run = (fn: () => Promise<void>) => {
    onClose();
    fn().catch(() => {});
  };

  return (
    <>
      <PickerSheet
        visible={open === 'network'}
        title={t('network.pick')}
        selected={network?.chainId ?? null}
        options={networks.map((n) => ({ key: n.chainId, label: n.name, sub: n.isTestnet ? t('network.testnet') : undefined }))}
        onSelect={(chainId) => run(() => selectNetwork(chainId))}
        onClose={onClose}
      />
      <PickerSheet
        visible={open === 'account'}
        title={t('account.pick')}
        selected={account?.id ?? null}
        options={accounts.map((a) => ({ key: a.id, label: accountName(t, a), sub: shortAddress(a.address) }))}
        onSelect={(id) => run(() => selectAccount(id))}
        onClose={onClose}
        footer={
          <SheetAction
            label={t('account.add')}
            icon={<PlusIcon />}
            busy={adding}
            onPress={() => {
              // The sheet stays open so the button can be pressed again (account 5, 6, 7…).
              // The new account shows up selected at the end of the list.
              setAdding(true);
              addAccount()
                .catch((err: unknown) => {
                  onClose();
                  toast(errorText(err));
                })
                .finally(() => setAdding(false));
            }}
          />
        }
      />
      <PickerSheet<AutoLockMinutes>
        visible={open === 'autoLock'}
        title={t('settings.autoLock')}
        selected={settings?.autoLockMinutes ?? null}
        options={AUTO_LOCK_OPTIONS.map((n) => ({ key: n, label: t('settings.autoLockValue', { n }) }))}
        onSelect={(n) => run(() => updateSettings({ autoLockMinutes: n }))}
        onClose={onClose}
      />
      <PickerSheet<Language>
        visible={open === 'language'}
        title={t('settings.language')}
        selected={language}
        options={[
          { key: 'ko', label: t('language.ko') },
          { key: 'en', label: t('language.en') },
        ]}
        onSelect={(lang) => run(() => setLanguage(lang))}
        onClose={onClose}
      />
    </>
  );
}
