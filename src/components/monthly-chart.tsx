import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip, Panel } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { MonthCount } from '@/domain/monthly';
import { useTheme } from '@/hooks/use-theme';

export type MonthlySeries = { key: string; label: string; unit: string; color: string; months: MonthCount[] };

const CHART_HEIGHT = 96;

/** 月ごとの件数の棒グラフ（直近12か月）。棒を押すとその月の数を上に出す */
export function MonthlyChart({ series }: { series: MonthlySeries[] }) {
  const theme = useTheme();
  const [key, setKey] = useState(series[0]?.key);
  const current = series.find((s) => s.key === key) ?? series[0];
  const [selected, setSelected] = useState<number | null>(null);
  if (!current) return null;

  const months = current.months;
  const index = selected ?? months.length - 1;
  const max = Math.max(1, ...months.map((m) => m.count));
  const shown = months[index];
  const total = months.reduce((sum, m) => sum + m.count, 0);

  return (
    <Panel>
      <View style={styles.chips}>
        {series.map((s) => (
          <Chip key={s.key} label={s.label} selected={s.key === current.key} onPress={() => setKey(s.key)} />
        ))}
      </View>
      <View style={styles.readout}>
        <ThemedText type="smallBold">
          {shown.year}年{shown.month}月 {shown.count}
          {current.unit}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          12か月で {total}
          {current.unit}
        </ThemedText>
      </View>
      <View style={[styles.plot, { borderBottomColor: theme.textSecondary + '55' }]}>
        {months.map((m, i) => (
          <Pressable
            key={`${m.year}-${m.month}`}
            onPress={() => setSelected(i)}
            accessibilityRole="button"
            accessibilityLabel={`${m.year}年${m.month}月 ${m.count}${current.unit}`}
            style={styles.column}>
            {m.count > 0 ? (
              <View
                style={[
                  styles.bar,
                  {
                    height: Math.max(4, (m.count / max) * CHART_HEIGHT),
                    backgroundColor: current.color,
                    opacity: i === index ? 1 : 0.55,
                  },
                ]}
              />
            ) : null}
          </Pressable>
        ))}
      </View>
      <View style={styles.labels}>
        {months.map((m, i) => (
          <ThemedText
            key={`${m.year}-${m.month}`}
            type="small"
            themeColor={i === index ? 'text' : 'textSecondary'}
            style={styles.label}>
            {m.month}
          </ThemedText>
        ))}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: Spacing.one },
  readout: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  plot: {
    height: CHART_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 3 },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  labels: { flexDirection: 'row', marginTop: -Spacing.one },
  label: { flex: 1, textAlign: 'center', fontSize: 11, lineHeight: 14 },
});
