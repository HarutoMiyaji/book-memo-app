import { Link } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { CardItem } from '@/components/card-item';
import { ThemedText } from '@/components/themed-text';
import { Button, EmptyState, Field, Panel, Section, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { searchBooks, searchCards } from '@/db/queries';
import type { BookWithCount, CardRow } from '@/db/types';

/** 検索結果で、本は最初にこの冊数だけ見せる（本が多くてもカードが下に押し出されないように） */
const BOOKS_COLLAPSED = 3;

/** 本棚の虫めがねから開く検索画面（本のタイトル・著者、カードの中身・タグ） */
export default function SearchScreen() {
  const db = useSQLiteContext();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ books: BookWithCount[]; cards: CardRow[] } | null>(null);
  const [showAllBooks, setShowAllBooks] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const [books, cards] = await Promise.all([searchBooks(db, q), searchCards(db, q)]);
      if (!cancelled) {
        setResults({ books, cards });
        setShowAllBooks(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, query]);

  const shown = query.trim() ? results : null;

  return (
    <StackScreen>
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder="本のタイトル・著者、カードの中身・タグで検索"
        clearButtonMode="while-editing"
        returnKeyType="search"
        autoFocus
      />
      {shown === null ? (
        <EmptyState title="探したいことばを入力" description="本のタイトル・著者、カードの中身、タグから探せます。" />
      ) : shown.books.length + shown.cards.length === 0 ? (
        <Section title="検索結果（0）">
          <EmptyState title="見つかりませんでした" description="別のことばで探してみてください。" />
        </Section>
      ) : (
        <>
          {shown.books.length > 0 ? (
            <Section title={`本（${shown.books.length}）`}>
              {(showAllBooks ? shown.books : shown.books.slice(0, BOOKS_COLLAPSED)).map((book) => (
                <BookResult key={book.id} book={book} />
              ))}
              {!showAllBooks && shown.books.length > BOOKS_COLLAPSED ? (
                <Button
                  variant="secondary"
                  small
                  label={`ほか${shown.books.length - BOOKS_COLLAPSED}冊を表示`}
                  onPress={() => setShowAllBooks(true)}
                />
              ) : null}
            </Section>
          ) : null}
          {shown.cards.length > 0 ? (
            <Section title={`カード（${shown.cards.length}）`}>
              {shown.cards.map((card) => (
                <CardItem key={card.id} card={card} showBook />
              ))}
            </Section>
          ) : null}
        </>
      )}
    </StackScreen>
  );
}

function BookResult({ book }: { book: BookWithCount }) {
  return (
    <Link href={{ pathname: '/book/[id]', params: { id: String(book.id) } }} asChild>
      <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <Panel style={styles.bookRow}>
          <BookCover book={book} width={32} height={46} />
          <View style={styles.flex}>
            <ThemedText numberOfLines={1}>{book.title}</ThemedText>
            {book.author ? (
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {book.author}
              </ThemedText>
            ) : null}
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {book.card_count} 枚
          </ThemedText>
        </Panel>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bookRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
