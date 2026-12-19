import { Stack, useLocalSearchParams } from 'expo-router';

import { CardItem } from '@/components/card-item';
import { ThemedText } from '@/components/themed-text';
import { EmptyState, StackScreen } from '@/components/ui';
import { listCardsByTag } from '@/db/queries';
import { useDbQuery } from '@/hooks/use-db-query';

/** タグごとのカード一覧（本をまたいで表示） */
export default function TagScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const { data: cards } = useDbQuery((db) => listCardsByTag(db, name));

  const bookCount = new Set(cards?.map((c) => c.book_id)).size;

  return (
    <StackScreen>
      <Stack.Screen options={{ title: `#${name}` }} />
      {cards ? (
        cards.length === 0 ? (
          <EmptyState title="カードがありません" description="このタグの付いたカードはまだありません。" />
        ) : (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              {bookCount}冊から {cards.length}枚
            </ThemedText>
            {cards.map((card) => (
              <CardItem key={card.id} card={card} showBook />
            ))}
          </>
        )
      ) : null}
    </StackScreen>
  );
}
