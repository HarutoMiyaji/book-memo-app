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
  tabs: { key: K; label: string }[];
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
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two, borderBottomWidth: 2, marginBottom: -1 },
});
