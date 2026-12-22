import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CardItem } from '@/components/card-item';
import { ThemedText } from '@/components/themed-text';
import { Button, EmptyState, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getCard, linkCards, listLinkedCards, listRelatedCandidates } from '@/db/queries';
import { rankRelated } from '@/domain/related';
import { useDbQuery } from '@/hooks/use-db-query';

/** もしかして関連？: 同じテーマに入っている別の本のカードを、共通のテーマが多い順に並べる */
export default function RelatedCardsScreen() {
  const cardId = Number(useLocalSearchParams<{ id: string }>().id);
  const { data, db } = useDbQuery(async (db) => {
    const card = await getCard(db, cardId);
    return {
      related: card ? await listRelatedCandidates(db, cardId, card.book_id) : [],
      linkedIds: (await listLinkedCards(db, cardId)).map((l) => l.id),
    };
  });
  // つないだカードは、この画面の中でも一覧から外す
  const [connected, setConnected] = useState<Set<number>>(new Set());

  if (!data) return null;
  const suggestions = rankRelated(data.related, new Set([...data.linkedIds, ...connected]), 100);

  const connect = async (toId: number) => {
    await linkCards(db, cardId, toId, '関連');
    setConnected((s) => new Set(s).add(toId));
  };

  return (
    <StackScreen>
      {suggestions.length > 0 ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            同じテーマに入っている、別の本のカードです。つなげたいものだけ「つなげる」を押してください。
          </ThemedText>
          {suggestions.map((s) => (
            <View key={s.id} style={styles.item}>
              <CardItem card={s} showBook />
              <Button small variant="secondary" label="つなげる" style={styles.alignStart} onPress={() => connect(s.id)} />
            </View>
          ))}
        </>
      ) : (
        <EmptyState
          title={connected.size > 0 ? `${connected.size}枚つなぎました` : '関連しそうなカードはありません'}
          description="同じテーマに入っている別の本のカードがあると、ここに出ます。"
        />
      )}
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  item: { gap: Spacing.two },
  alignStart: { alignSelf: 'flex-start' },
});
