import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { EmptyState, Panel, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { deleteFromTrash, listTrash, restoreFromTrash, RestoreError, TRASH_DAYS, type TrashItem } from '@/db/trash';
import { useDbQuery } from '@/hooks/use-db-query';

function daysLeft(item: TrashItem) {
  return Math.max(0, TRASH_DAYS - Math.floor((Date.now() - item.deleted_at) / 86400000));
}

/** 最近削除した項目: 削除した本・カードを 30 日間は戻せる */
export default function TrashScreen() {
  const { data: items, reload, db } = useDbQuery(listTrash);

  const restore = async (item: TrashItem) => {
    try {
      await restoreFromTrash(db, item.id);
      await reload();
    } catch (e) {
      Alert.alert('戻せませんでした', e instanceof RestoreError ? e.message : String(e));
    }
  };

  const open = (item: TrashItem) => {
    Alert.alert(item.title, undefined, [
      { text: '元に戻す', onPress: () => restore(item) },
      {
        text: '今すぐ完全に削除',
        style: 'destructive',
        onPress: () =>
          Alert.alert('完全に削除しますか？', 'この操作は取り消せません。', [
            { text: 'キャンセル', style: 'cancel' },
            {
              text: '完全に削除',
              style: 'destructive',
              onPress: async () => {
                await deleteFromTrash(db, item.id);
                await reload();
              },
            },
          ]),
      },
      { text: 'キャンセル', style: 'cancel' },
    ]);
  };

  return (
    <StackScreen>
      <ThemedText type="small" themeColor="textSecondary">
        削除した本・カード・テーマは、{TRASH_DAYS}日たつと完全に削除されます。押すと元に戻せます。
      </ThemedText>
      {items && items.length === 0 ? (
        <EmptyState title="削除した項目はありません" description="本・カード・テーマを削除すると、ここに入ります。" />
      ) : null}
      <View style={styles.list}>
        {items?.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => open(item)}
            accessibilityRole="button"
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Panel style={styles.row}>
              <View style={styles.flex}>
                <ThemedText numberOfLines={2}>{item.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {item.kind === 'book'
                    ? `本（カード ${item.card_count} 枚）`
                    : item.kind === 'theme'
                      ? `テーマ（カード ${item.card_count} 枚）`
                      : 'カード'}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                あと{daysLeft(item)}日
              </ThemedText>
            </Panel>
          </Pressable>
        ))}
      </View>
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1, gap: 2 },
});
