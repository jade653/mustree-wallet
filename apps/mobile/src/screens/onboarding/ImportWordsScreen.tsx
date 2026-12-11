import * as Clipboard from 'expo-clipboard';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ClipboardIcon } from '../../components/icons';
import { Screen, ScreenTitle } from '../../components/Screen';
import { TextLink } from '../../components/TextLink';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { colors, fontFamily } from '../../theme';
import { onboardingSecrets } from '../../wallet/onboardingSecrets';
import { useWallet } from '../../wallet/WalletProvider';

const COUNT = 12;
const WORD = /^[a-z]+$/;

/** Figma "지갑 불러오기" (84:2). Also the "forgot password" path, which replaces this phone's wallet. */
export function ImportWordsScreen({ navigation, route }: RootScreenProps<'ImportWords'>) {
  const t = useT();
  const { demo } = useWallet();
  const replace = route.params?.replace ?? false;
  const [words, setWords] = useState<string[]>(() => Array(COUNT).fill(''));
  const [focused, setFocused] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputs = useRef<(TextInputInstance | null)[]>([]);

  const filled = words.filter((w) => w.trim().length > 0).length;

  const fill = (list: string[]) => {
    const next = Array(COUNT).fill('');
    list.slice(0, COUNT).forEach((w, i) => (next[i] = w));
    setWords(next);
    setError(null);
  };

  const setWord = (index: number, text: string) => {
    // Pasting the whole phrase into one cell spreads it across the cells.
    const parts = text.toLowerCase().trim().split(/\s+/);
    if (parts.length > 1) {
      fill([...words.slice(0, index), ...parts]);
      return;
    }
    const next = [...words];
    next[index] = text.toLowerCase().replace(/\s/g, '');
    setWords(next);
    setError(null);
  };

  const paste = async () => {
    const text = await Clipboard.getStringAsync();
    if (text) fill(text.toLowerCase().trim().split(/\s+/));
  };

  const next = () => {
    const clean = words.map((w) => w.trim());
    if (!clean.every((w) => WORD.test(w))) {
      setError(t('import.invalid'));
      return;
    }
    onboardingSecrets.setImportWords(clean);
    navigation.navigate('ImportPassword', { replace });
  };

  const columns = [0, 1].map((c) => Array.from({ length: COUNT / 2 }, (_, i) => c * (COUNT / 2) + i));

  return (
    <Screen
      back={() => {
        onboardingSecrets.clear();
        navigation.goBack();
      }}
      footer={<Button label={t('common.next')} onPress={next} disabled={filled < COUNT} />}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ScreenTitle title={t('import.title')} subtitle={t('import.subtitle')} />
        <View style={styles.block}>
          <View style={styles.toolbar}>
            <AppText variant="label" weight={400}>
              {`${filled} `}
              <AppText variant="label" weight={400} color={colors.textSecondary}>
                {`/ ${COUNT}`}
              </AppText>
            </AppText>
            <Pressable onPress={paste} style={styles.paste} accessibilityRole="button" hitSlop={6}>
              <ClipboardIcon />
              <AppText variant="label" weight={400} color={colors.primarySoft}>
                {t('common.paste')}
              </AppText>
            </Pressable>
          </View>
          <View style={styles.grid}>
            {columns.map((col, c) => (
              <View key={c} style={styles.column}>
                {col.map((i) => (
                  <Pressable key={i} onPress={() => inputs.current[i]?.focus()} style={[styles.cell, focused === i && styles.cellFocused]}>
                    <AppText variant="label" weight={400} color={colors.textTertiary} style={styles.num}>
                      {i + 1}
                    </AppText>
                    <TextInput
                      ref={(el) => {
                        inputs.current[i] = el;
                      }}
                      value={words[i]}
                      onChangeText={(text) => setWord(i, text)}
                      onFocus={() => setFocused(i)}
                      onBlur={() => setFocused((f) => (f === i ? null : f))}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="off"
                      spellCheck={false}
                      importantForAutofill="no"
                      secureTextEntry={false}
                      returnKeyType={i < COUNT - 1 ? 'next' : 'done'}
                      onSubmitEditing={() => (i < COUNT - 1 ? inputs.current[i + 1]?.focus() : next())}
                      blurOnSubmit={i === COUNT - 1}
                      accessibilityLabel={`${i + 1}`}
                      selectionColor={colors.primary}
                      style={styles.input}
                    />
                  </Pressable>
                ))}
              </View>
            ))}
          </View>
        </View>
        {replace ? (
          <AppText variant="caption" color={colors.warning}>
            {t('import.replaceNote')}
          </AppText>
        ) : null}
        {error ? (
          <AppText variant="caption" color={colors.danger} accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        {demo ? <TextLink label={t('import.fillDemo')} size={14} onPress={() => fill([...demo.words])} /> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
  block: { gap: 12 },
  toolbar: { height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  paste: { height: 32, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  grid: { flexDirection: 'row', gap: 8 },
  column: { flex: 1, minWidth: 0, gap: 8 },
  cell: {
    height: 48,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
  },
  cellFocused: { borderColor: colors.primary },
  num: { width: 18 },
  input: { flex: 1, minWidth: 0, padding: 0, color: colors.text, fontFamily: fontFamily[400], fontSize: 16, letterSpacing: -0.2, outlineWidth: 0, outlineStyle: 'solid' },
});
