import { Link, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { OptionSheet } from '@/components/option-sheet';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACCENT, Button, EmptyState, Section, TabScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listBooks } from '@/db/queries';
import { BOOK_STATUSES, type BookWithCount } from '@/db/types';
import {
  filterBooks,
  filterLabel,
  filterOptions,
  SHELF_SORTS,
  sortBooks,
  type ShelfFilter,
  type ShelfSort,
} from '@/domain/bookshelf';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { getShelfSort, setShelfSort } from '@/lib/shelf-sort';

export default function BookshelfScreen() {
  const { data: allBooks } = useDbQuery(listBooks);
  const theme = useTheme();
  const [sort, setSort] = useState<ShelfSort>(getShelfSort);
  const [filter, setFilter] = useState<ShelfFilter>('all');
  const [sheet, setSheet] = useState<'sort' | 'filter' | null>(null);

  const options = allBooks ? filterOptions(allBooks) : [];
  // 絞り込んでいたテーマ・著者がなくなったら、すべての本に戻す
  const activeFilter = options.some((o) => o.value === filter) ? filter : 'all';
  const books = allBooks ? sortBooks(filterBooks(allBooks, activeFilter), sort) : undefined;

  const reading = books?.filter((b) => b.status === 'reading') ?? [];
  const others = BOOK_STATUSES.filter((s) => s.value !== 'reading').map((s) => ({
    ...s,
    books: books?.filter((b) => b.status === s.value) ?? [],
  }));

  return (
    <TabScreen
      title="本棚"
      right={
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/search')}
            accessibilityRole="button"
            accessibilityLabel="検索"
            hitSlop={8}
            style={({ pressed }) => [styles.searchButton, { opacity: pressed ? 0.6 : 1 }]}>
            <SymbolView
              name="magnifyingglass"
              size={22}
              tintColor={theme.text}
              fallback={<ThemedText>検索</ThemedText>}
            />
          </Pressable>
          <Button small label="＋ 本を登録" onPress={() => router.push('/book/new')} />
        </View>
      }>
      {allBooks && allBooks.length >= 2 ? (
        <View style={styles.toolbar}>
          <ToolbarButton
            label={SHELF_SORTS.find((o) => o.value === sort)?.label ?? ''}
            onPress={() => setSheet('sort')}
          />
          <ToolbarButton
            label={filterLabel(activeFilter)}
            active={activeFilter !== 'all'}
            onPress={() => setSheet('filter')}
          />
          {activeFilter !== 'all' ? (
            <Pressable
              onPress={() => setFilter('all')}
              accessibilityRole="button"
              accessibilityLabel="絞り込みを解除"
              hitSlop={8}
              style={({ pressed }) => [styles.clear, { opacity: pressed ? 0.6 : 1 }]}>
              <ThemedText type="small" themeColor="textSecondary">
                解除
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {allBooks && allBooks.length === 0 ? (
        <EmptyState
          title="まだ本がありません"
          description="「＋ 本を登録」から、いま読んでいる本を追加しましょう。"
        />
      ) : null}

      {activeFilter !== 'all' && books ? (
        <ThemedText type="small" themeColor="textSecondary">
          {filterLabel(activeFilter)}の本 {books.length}冊
        </ThemedText>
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

      <OptionSheet
        visible={sheet === 'sort'}
        title="並べ替え"
        options={SHELF_SORTS}
        selected={sort}
        onSelect={(value) => {
          setSort(value);
          setShelfSort(value);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <OptionSheet
        visible={sheet === 'filter'}
        title="絞り込み（テーマ・著者）"
        options={options}
        selected={activeFilter}
        onSelect={(value) => {
          setFilter(value);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
    </TabScreen>
  );
}

/** 並べ替え・絞り込みの今の状態を見せ、押すと選択肢を出すボタン */
function ToolbarButton({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.toolbarButton,
        { backgroundColor: active ? ACCENT : theme.backgroundElement, opacity: pressed ? 0.7 : 1 },
      ]}>
      <ThemedText type="small" numberOfLines={1} style={{ color: active ? '#ffffff' : theme.text, flexShrink: 1 }}>
        {label}
      </ThemedText>
      <ThemedText type="small" style={{ color: active ? '#ffffff' : theme.textSecondary }}>
        ▾
      </ThemedText>
    </Pressable>
  );
}

/** 読書中の本は大きく表示し、すぐ記録できるようにする */
function ReadingBook({ book }: { book: BookWithCount }) {
  return (
    <Link href={{ pathname: '/book/[id]', params: { id: String(book.id) } }} asChild>
      <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        <ThemedView type="backgroundElement" style={styles.readingCard}>
          <BookCover book={book} width={84} height={120} showTitle />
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
          <BookCover book={book} width={32} height={46} />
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
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  searchButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  toolbarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    maxWidth: '45%',
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: 18,
  },
  clear: { paddingHorizontal: Spacing.one },
});
