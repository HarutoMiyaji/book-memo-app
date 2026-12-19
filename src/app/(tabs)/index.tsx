import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button, EmptyState, Section, TabScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listBooks } from '@/db/queries';
import { BOOK_STATUSES, type BookWithCount } from '@/db/types';
import { useDbQuery } from '@/hooks/use-db-query';
import { coverColor } from '@/lib/cover';

export default function BookshelfScreen() {
  const { data: books } = useDbQuery(listBooks);

  const reading = books?.filter((b) => b.status === 'reading') ?? [];
  const others = BOOK_STATUSES.filter((s) => s.value !== 'reading').map((s) => ({
    ...s,
    books: books?.filter((b) => b.status === s.value) ?? [],
  }));

  return (
    <TabScreen
      title="本棚"
      right={<Button small label="＋ 本を登録" onPress={() => router.push('/book/new')} />}>
      {books && books.length === 0 ? (
        <EmptyState
          title="まだ本がありません"
          description="「＋ 本を登録」から、いま読んでいる本を追加しましょう。"
        />
      ) : null}

      {reading.length > 0 ? (
        <Section title="読書中">
          {reading.map((book) => (
            <ReadingBook key={book.id} book={book} />
          ))}
        </Section>
      ) : null}

      {others
        .filter((group) => group.books.length > 0)
        .map((group) => (
          <Section key={group.value} title={`${group.label}（${group.books.length}）`}>
            {group.books.map((book) => (
              <BookRow key={book.id} book={book} />
            ))}
          </Section>
        ))}
    </TabScreen>
  );
}

/** 読書中の本は大きく表示し、すぐ記録できるようにする */
function ReadingBook({ book }: { book: BookWithCount }) {
  return (
    <Link href={{ pathname: '/book/[id]', params: { id: String(book.id) } }} asChild>
      <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        <ThemedView type="backgroundElement" style={styles.readingCard}>
          <View style={[styles.cover, { backgroundColor: coverColor(book.title) }]}>
            <ThemedText style={styles.coverText} numberOfLines={3}>
              {book.title}
            </ThemedText>
          </View>
          <View style={styles.readingBody}>
            <ThemedText type="smallBold" numberOfLines={2} style={styles.bookTitle}>
              {book.title}
            </ThemedText>
            {book.author ? (
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {book.author}
              </ThemedText>
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              カード {book.card_count} 枚
            </ThemedText>
            <Button
              small
              label="記録"
              style={styles.recordButton}
              onPress={() =>
                router.push({ pathname: '/card/new', params: { bookId: String(book.id) } })
              }
            />
          </View>
        </ThemedView>
      </Pressable>
    </Link>
  );
}

function BookRow({ book }: { book: BookWithCount }) {
  return (
    <Link href={{ pathname: '/book/[id]', params: { id: String(book.id) } }} asChild>
      <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <ThemedView type="backgroundElement" style={styles.row}>
          <View style={styles.rowBody}>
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
        </ThemedView>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  readingCard: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: Spacing.three - 4,
    gap: Spacing.three,
  },
  cover: {
    width: 84,
    height: 120,
    borderRadius: 8,
    padding: Spacing.two,
    justifyContent: 'flex-end',
  },
  coverText: { color: '#ffffff', fontSize: 12, lineHeight: 16, fontWeight: 700 },
  readingBody: { flex: 1, gap: Spacing.one },
  bookTitle: { fontSize: 16, lineHeight: 22 },
  recordButton: { alignSelf: 'flex-start', marginTop: 'auto' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: Spacing.three - 4,
    gap: Spacing.two,
  },
  rowBody: { flex: 1 },
});
