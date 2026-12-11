import * as Clipboard from 'expo-clipboard';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { RowChevron } from '../../components/icons';
import { MustreeLogo } from '../../components/Logo';
import { Screen } from '../../components/Screen';
import { useToast } from '../../components/Toast';
import { WalletSheets, type WalletSheetKind } from '../../components/WalletSheets';
import { useI18n } from '../../i18n';
import { accountName, shortAddress } from '../../lib/format';
import type { TabScreenProps } from '../../navigation/types';
import { colors, space } from '../../theme';
import { useWalletData } from '../../wallet/WalletData';
import { useWallet } from '../../wallet/WalletProvider';

/** Figma "설정" (91:2). */
export function SettingsScreen({ navigation }: TabScreenProps<'Settings'>) {
  const { t, language } = useI18n();
  const toast = useToast();
  const { client, refreshStatus } = useWallet();
  const { account, network, settings } = useWalletData();
  const [sheet, setSheet] = useState<WalletSheetKind>(null);

  const copy = async () => {
    if (!account) return;
    await Clipboard.setStringAsync(account.address);
    toast(t('common.copied'));
  };

  const lock = async () => {
    await client.lock();
    await refreshStatus();
  };

  return (
    <Screen headerTitle={t('settings.title')} inTabs>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.accountRow}>
          <Pressable onPress={() => setSheet('account')} style={styles.accountMain} accessibilityRole="button" accessibilityLabel={t('account.pick')}>
            <View style={styles.avatar}>
              <MustreeLogo width={28} />
            </View>
            <View style={styles.accountText}>
              <AppText variant="section" numberOfLines={1}>
                {account ? accountName(t, account) : ' '}
              </AppText>
              <AppText variant="label" weight={400} color={colors.textSecondary}>
                {account ? shortAddress(account.address) : ''}
              </AppText>
            </View>
          </Pressable>
          <Pressable onPress={copy} style={styles.copyButton} accessibilityRole="button">
            <AppText variant="small" weight={600}>
              {t('settings.copyAddress')}
            </AppText>
          </Pressable>
        </View>

        <View style={styles.divider} />

        <Section title={t('settings.wallet')}>
          <Row label={t('settings.network')} value={network?.name} onPress={() => setSheet('network')} />
          <Row
            label={t('settings.autoLock')}
            value={settings ? t('settings.autoLockValue', { n: settings.autoLockMinutes }) : undefined}
            onPress={() => setSheet('autoLock')}
          />
          <Row label={t('settings.language')} value={t(language === 'ko' ? 'language.ko' : 'language.en')} onPress={() => setSheet('language')} />
        </Section>

        <Section title={t('settings.security')}>
          <Row label={t('settings.reveal')} onPress={() => navigation.navigate('Reveal')} />
          <Row label={t('settings.lockNow')} onPress={lock} />
          <Row label={t('settings.reset')} danger onPress={() => navigation.navigate('Reset')} />
        </Section>
      </ScrollView>
      <WalletSheets open={sheet} onClose={() => setSheet(null)} />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <AppText variant="small" weight={500} color={colors.textSecondary} style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function Row({ label, value, danger, onPress }: { label: string; value?: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <AppText variant="body" weight={500} color={danger ? colors.danger : colors.text} style={styles.rowLabel}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="meta" weight={500} color={colors.textSecondary}>
          {value}
        </AppText>
      ) : null}
      <RowChevron />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: 20, paddingBottom: 24 },
  accountRow: { paddingTop: 4, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 14 },
  accountMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  accountText: { flex: 1, gap: 2 },
  copyButton: { height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, marginHorizontal: -space.screenX, backgroundColor: colors.border },
  sectionTitle: { paddingBottom: 2 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowLabel: { flex: 1, lineHeight: undefined },
  pressed: { opacity: 0.7 },
});
