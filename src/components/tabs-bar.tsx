import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ACCENT } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** 画面の上に置く切り替えタブ（選んでいるタブに下線） */
export function TabsBar<K extends string>({
  tabs,
  selected,
  onSelect,
}: {
  /** badge は未回答の数など。0 なら出さない */
  tabs: { key: K; label: string; badge?: number }[];
  selected: K;
  onSelect: (key: K) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { borderBottomColor: theme.backgroundSelected }]}>
      {tabs.map((t) => {
        const on = t.key === selected;
        return (
          <Pressable
            key={t.key}
            onPress={() => onSelect(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.tab, { borderBottomColor: on ? ACCENT : 'transparent' }]}>
            <ThemedText type={on ? 'smallBold' : 'small'} themeColor={on ? 'text' : 'textSecondary'}>
              {t.label}
            </ThemedText>
            {t.badge ? (
              <View style={styles.badge}>
                <ThemedText type="smallBold" style={styles.badgeText}>
                  {t.badge}
                </ThemedText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 44,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  badge: { backgroundColor: '#E5484D', borderRadius: 999, minWidth: 18, paddingHorizontal: 5, alignItems: 'center' },
  badgeText: { color: '#ffffff', fontSize: 11, lineHeight: 16 },
});
