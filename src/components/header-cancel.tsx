import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ACCENT } from '@/components/ui';

/** モーダル画面の左上に置く「キャンセル」。入力中の内容は保存せずに閉じる */
export function HeaderCancel() {
  return (
    <Pressable
      onPress={() => router.back()}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="キャンセル"
      style={styles.button}>
      <ThemedText style={styles.label}>キャンセル</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 4 },
  label: { color: ACCENT, fontSize: 17 },
});
