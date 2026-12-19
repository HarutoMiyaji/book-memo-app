import { Dimensions, Modal, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACCENT } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Option<T extends string> = { value: T; label: string };

/**
 * 画面の上に重ねて下から出す選択シート。
 * 画面の中に差し込まないので、下の要素がずれない。
 */
export function OptionSheet<T extends string>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: Option<T>[];
  selected?: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaProvider>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="閉じる" />
      <ThemedView type="backgroundElement" style={styles.sheet}>
        <SafeAreaView edges={['bottom']} style={styles.inner}>
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.title}>
            {title}
          </ThemedText>
          <ScrollView
            style={{ maxHeight: Dimensions.get('window').height * 0.6 }}
            contentContainerStyle={styles.options}>
            {options.map((o) => {
              const isSelected = o.value === selected;
              return (
                <Pressable
                  key={o.value}
                  onPress={() => onSelect(o.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: isSelected ? ACCENT : theme.backgroundSelected,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}>
                  <ThemedText style={[styles.optionText, { color: isSelected ? '#ffffff' : theme.text }]}>
                    {o.label}
                  </ThemedText>
                  {isSelected ? <ThemedText style={styles.check}>✓</ThemedText> : null}
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [styles.cancel, { opacity: pressed ? 0.6 : 1 }]}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              キャンセル
            </ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.two,
  },
  title: { textAlign: 'center', marginBottom: Spacing.one },
  options: { gap: Spacing.two },
  option: {
    minHeight: 52,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionText: { fontWeight: 700 },
  check: { color: '#ffffff', fontWeight: 700 },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
