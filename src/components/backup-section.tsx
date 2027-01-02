import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { exportBackup, pickBackup, restoreBackup } from '@/db/backup';
import { deleteAllCoverFiles, refetchMissingCovers } from '@/lib/cover-image';

/** バックアップの書き出しと復元（データは端末の外の、ユーザーが選んだ場所にだけ保存される） */
export function BackupSection({ onRestored }: { onRestored: () => void }) {
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    setBusy(true);
    try {
      await exportBackup(db);
    } catch (e) {
      Alert.alert('書き出せませんでした', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const doRestore = async () => {
    setBusy(true);
    try {
      const picked = await pickBackup(db);
      if (!picked) return;
      const date = new Date(picked.exportedAt).toLocaleString('ja-JP');
      Alert.alert(
        'このバックアップで置き換えますか？',
        [
          `${date} のバックアップ`,
          `本: ${picked.current.books}冊 → ${picked.books}冊`,
          `カード: ${picked.current.cards}枚 → ${picked.cards}枚`,
          'いまのデータは消えて、元に戻せません。',
        ].join('\n'),
        [
          { text: 'キャンセル', style: 'cancel' },
          {
            text: '置き換える',
            style: 'destructive',
            onPress: async () => {
              try {
                await restoreBackup(db, picked.backup);
                // 復元した本はどれも表紙なしになるので、前の表紙画像は消す
                deleteAllCoverFiles();
                onRestored();
                // 表紙はバックアップに含めないので、ISBN から取り直す（終わったら一覧を更新）
                refetchMissingCovers(db)
                  .then(onRestored)
                  .catch(() => {});
                Alert.alert('復元しました', `本 ${picked.books}冊・カード ${picked.cards}枚を読み込みました。`);
              } catch (e) {
                Alert.alert('復元できませんでした', e instanceof Error ? e.message : String(e));
              }
            },
          },
        ],
      );
    } catch (e) {
      Alert.alert('読み込めませんでした', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="データ">
      <View style={styles.buttons}>
        <Button variant="secondary" label="バックアップを書き出す" onPress={doExport} disabled={busy} />
        <Button variant="secondary" label="バックアップから復元" onPress={doRestore} disabled={busy} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        書き出したファイルは「ファイル」アプリや iCloud Drive などに保存できます。機種変更のときは、新しい端末で「復元」から読み込んでください。
      </ThemedText>
    </Section>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: Spacing.two },
});
