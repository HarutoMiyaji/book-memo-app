import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CardTypeBadge } from '@/components/card-item';
import { ThemedText } from '@/components/themed-text';
import { EmptyState, Field, Panel, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { addCardToTheme, listCardsForTheme } from '@/db/themes';
import type { CardRow } from '@/db/types';

/** テーマに入れるカードを選ぶ（押すと入る。続けていくつでも選べる） */
export default function AddThemeCardsScreen() {
  const db = useSQLiteContext();
  const themeId = Number(useLocalSearchParams<{ id: string }>().id);
  const [query, setQuery] = useState('');
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [added, setAdded] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const rows = await listCardsForTheme(db, themeId, query);
      if (!cancelled) setCards(rows);
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, themeId, query]);

  const add = async (card: CardRow) => {
    await addCardToTheme(db, themeId, card.id);
    setAdded((n) => n + 1);
    setCards((rows) => rows?.filter((c) => c.id !== card.id) ?? null);
  };

  return (
    <StackScreen>
      <Stack.Screen options={{ title: added > 0 ? `カードを追加（${added}枚入れた）` : 'カードを追加' }} />
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder="本のタイトル・カードの中身・タグで絞る"
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      {cards && cards.length === 0 ? (
        <EmptyState
          title={query.trim() ? '見つかりませんでした' : '入れられるカードがありません'}
          description={query.trim() ? '別のことばで探してみてください。' : 'すべてのカードがこのテーマに入っています。'}
        />
      ) : null}
      <View style={styles.list}>
        {cards?.map((card) => (
          <Pressable
            key={card.id}
            onPress={() => add(card)}
            accessibilityRole="button"
            accessibilityLabel={`このカードをテーマに入れる: ${card.body}`}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Panel style={styles.row}>
              <View style={styles.flex}>
                <View style={styles.meta}>
                  <CardTypeBadge type={card.type} />
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.flex}>
                    『{card.book_title}』
                  </ThemedText>
                </View>
                <ThemedText numberOfLines={3}>{card.body}</ThemedText>
              </View>
              <ThemedText themeColor="textSecondary">＋</ThemedText>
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
  flex: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.one },
});
