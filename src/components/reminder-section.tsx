import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, useColorScheme, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACCENT, Panel, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getReminderSetting, saveReminderSetting, type ReminderSetting } from '@/lib/review-reminder';

function toDate({ hour, minute }: ReminderSetting) {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d;
}

/** 毎日の復習を知らせる通知の設定（時刻は分単位で選べる） */
export function ReminderSection() {
  const scheme = useColorScheme();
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

  const setTime = (date: Date | undefined) => {
    if (!date) return;
    const hour = date.getHours();
    const minute = date.getMinutes();
    if (hour === setting.hour && minute === setting.minute) return;
    update({ ...setting, hour, minute });
  };

  const timeLabel = `${setting.hour}:${String(setting.minute).padStart(2, '0')}`;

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
          <View style={styles.row}>
            <ThemedText style={styles.flex}>時刻</ThemedText>
            {Platform.OS === 'ios' ? (
              <DateTimePicker
                value={toDate(setting)}
                mode="time"
                display="compact"
                locale="ja-JP"
                themeVariant={scheme === 'dark' ? 'dark' : 'light'}
                accentColor={ACCENT}
                onChange={(_, date) => setTime(date)}
              />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`通知の時刻 ${timeLabel}。タップして変更`}
                onPress={() =>
                  DateTimePickerAndroid.open({
                    value: toDate(setting),
                    mode: 'time',
                    is24Hour: true,
                    onChange: (event, date) => {
                      if (event.type === 'set') setTime(date);
                    },
                  })
                }>
                <ThemedView type="backgroundSelected" style={styles.timeButton}>
                  <ThemedText>{timeLabel}</ThemedText>
                </ThemedView>
              </Pressable>
            )}
          </View>
        ) : null}
      </Panel>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1, gap: 2 },
  timeButton: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
});
