import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ACCENT } from '@/components/ui';

/** モーダル画面の左上に置く「キャンセル」。入力中の内容は保存せずに閉じる（変更をその場で保存する画面は「閉じる」にする） */
export function HeaderCancel({ label = 'キャンセル' }: { label?: string }) {
  return (
    <Pressable
      onPress={() => router.back()}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.button}>
      <ThemedText style={styles.label}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 4 },
  label: { color: ACCENT, fontSize: 17 },
});
