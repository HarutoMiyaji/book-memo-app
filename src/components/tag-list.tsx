import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

/** タグの一覧。タップするとそのタグのカード一覧へ */
export function TagList({ names, counts }: { names: string[]; counts?: Record<string, number> }) {
  if (names.length === 0) return null;
  return (
    <View style={styles.row}>
      {names.map((name) => (
        <Link key={name} href={{ pathname: '/tag/[name]', params: { name } }} asChild>
          <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })} accessibilityRole="link">
            <ThemedView type="backgroundSelected" style={styles.tag}>
              <ThemedText type="small">
                #{name}
                {counts?.[name] != null ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {` ${counts[name]}`}
                  </ThemedText>
                ) : null}
              </ThemedText>
            </ThemedView>
          </Pressable>
        </Link>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
});
