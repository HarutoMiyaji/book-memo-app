import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Panel } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { DayCount } from '@/domain/review-stats';
import { useTheme } from '@/hooks/use-theme';

const CHART_HEIGHT = 72;
const COLOR = '#2fa36b';

/** 直近14日の復習回数の棒グラフ。棒を押すとその日の回数を上に出す */
export function ReviewDaysChart({ days }: { days: DayCount[] }) {
  const theme = useTheme();
  const [selected, setSelected] = useState<number | null>(null);
  const index = selected ?? days.length - 1;
  const max = Math.max(1, ...days.map((d) => d.count));
  const shown = days[index];
  if (!shown) return null;

  return (
    <Panel>
      <View style={styles.readout}>
        <ThemedText type="smallBold">
          {shown.date.getMonth() + 1}/{shown.date.getDate()} {shown.count}枚
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          直近14日の復習
        </ThemedText>
      </View>
      <View style={[styles.plot, { borderBottomColor: theme.textSecondary + '55' }]}>
        {days.map((d, i) => (
          <Pressable
            key={d.date.getTime()}
            onPress={() => setSelected(i)}
            accessibilityRole="button"
            accessibilityLabel={`${d.date.getMonth() + 1}月${d.date.getDate()}日 ${d.count}枚`}
            style={styles.column}>
            {d.count > 0 ? (
              <View
                style={[
                  styles.bar,
                  {
                    height: Math.max(4, (d.count / max) * CHART_HEIGHT),
                    backgroundColor: COLOR,
                    opacity: i === index ? 1 : 0.55,
                  },
                ]}
              />
            ) : null}
          </Pressable>
        ))}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  plot: {
    height: CHART_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 2 },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
});
