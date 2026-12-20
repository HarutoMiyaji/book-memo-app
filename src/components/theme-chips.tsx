import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

/** カードが入っているテーマの一覧。押すとそのテーマの画面へ */
export function ThemeChips({ themes }: { themes: { id: number; name: string }[] }) {
  if (themes.length === 0) return null;
  return (
    <View style={styles.row}>
      {themes.map((theme) => (
        <Link key={theme.id} dismissTo href={{ pathname: '/theme/[id]', params: { id: String(theme.id) } }} asChild>
          <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })} accessibilityRole="link">
            <ThemedView type="backgroundSelected" style={styles.chip}>
              <ThemedText type="small">{theme.name}</ThemedText>
            </ThemedView>
          </Pressable>
        </Link>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
});
