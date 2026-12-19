import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BackupSection } from '@/components/backup-section';
import { ReminderSection } from '@/components/reminder-section';
import { ThemedText } from '@/components/themed-text';
import { Chip, Panel, Section, TabScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  getThemePreference,
  setThemePreference,
  THEME_OPTIONS,
  type ThemePreference,
} from '@/lib/theme-preference';

/** 設定: 表示・通知・データ（バックアップ） */
export default function SettingsScreen() {
  const [theme, setTheme] = useState<ThemePreference>(getThemePreference);

  return (
    <TabScreen title="設定">
      <Section title="表示">
        <Panel style={styles.settingRow}>
          <ThemedText style={styles.flex}>テーマ</ThemedText>
          <View style={styles.chips}>
            {THEME_OPTIONS.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={theme === o.value}
                onPress={() => {
                  setThemePreference(o.value);
                  setTheme(o.value);
                }}
              />
            ))}
          </View>
        </Panel>
        <ThemedText type="small" themeColor="textSecondary">
          「自動」は iPhone の外観設定（ライト／ダーク）に合わせます。
        </ThemedText>
      </Section>

      <ReminderSection />

      {/* 復元後の一覧は、各タブを開いたときに読み直される */}
      <BackupSection onRestored={() => {}} />

      <Link href="/trash" asChild>
        <Pressable accessibilityRole="link" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
          <Panel style={styles.settingRow}>
            <ThemedText style={styles.flex}>最近削除した項目</ThemedText>
            <ThemedText themeColor="textSecondary">›</ThemedText>
          </Panel>
        </Pressable>
      </Link>

      <ThemedText type="small" themeColor="textSecondary">
        データはこの端末の中だけに保存されています。
      </ThemedText>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', gap: Spacing.one },
});
