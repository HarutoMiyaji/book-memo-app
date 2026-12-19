import { useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ACCENT, Chip, Panel, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  getReminderSetting,
  REMINDER_HOURS,
  saveReminderSetting,
  type ReminderSetting,
} from '@/lib/review-reminder';

/** 毎日の復習を知らせる通知の設定 */
export function ReminderSection() {
  const [setting, setSetting] = useState<ReminderSetting>(getReminderSetting);

  const update = async (next: ReminderSetting) => {
    setSetting(next);
    const ok = await saveReminderSetting(next);
    if (!ok) {
      setSetting({ ...next, enabled: false });
      Alert.alert(
        '通知が許可されていません',
        'iPhone の「設定」→「通知」から、このアプリ（Expo Go）の通知を許可してください。',
      );
    }
  };

  return (
    <Section title="通知">
      <Panel>
        <View style={styles.row}>
          <View style={styles.flex}>
            <ThemedText type="smallBold">毎日の復習を知らせる</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              決まった時刻に、復習タブを開くよう通知します
            </ThemedText>
          </View>
          <Switch
            value={setting.enabled}
            onValueChange={(enabled) => update({ ...setting, enabled })}
            trackColor={{ true: ACCENT }}
            accessibilityLabel="毎日の復習を知らせる"
          />
        </View>
        {setting.enabled ? (
          <View style={styles.hours}>
            {REMINDER_HOURS.map((hour) => (
              <Chip
                key={hour}
                label={`${hour}:00`}
                selected={setting.hour === hour}
                onPress={() => update({ ...setting, hour, minute: 0 })}
              />
            ))}
          </View>
        ) : null}
      </Panel>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1, gap: 2 },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
