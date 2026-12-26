import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { CardItem } from '@/components/card-item';
import { ChapterList } from '@/components/chapter-list';
import { OptionSheet } from '@/components/option-sheet';
import { TabsBar } from '@/components/tabs-bar';
import { ThemedText } from '@/components/themed-text';
import { ACCENT, Button, Chip, EmptyState, Panel, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listChapters } from '@/db/chapters';
import { exportBookMarkdown } from '@/db/markdown-export';
import { getBook, listCardsForBook, updateBookStatus } from '@/db/queries';
import { BOOK_STATUSES, bookStatusLabel, CARD_TYPES, type Book, type BookStatus, type CardType, type Chapter } from '@/db/types';
import { trashBook } from '@/db/trash';
import { useDbQuery } from '@/hooks/use-db-query';
import { CHAPTER_PROMPT, REFLECTION_LABEL, REFLECTION_PROMPTS } from '@/lib/prompts';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookId = Number(id);
  const { data, reload, db } = useDbQuery(async (db) => ({
    book: await getBook(db, bookId),
    cards: await listCardsForBook(db, bookId),
    chapters: await listChapters(db, bookId),
  }));
  const [filter, setFilter] = useState<CardType | 'all'>('all');
  const [choosingStatus, setChoosingStatus] = useState(false);
  const [tab, setTab] = useState<'cards' | 'chapters'>('cards');

  if (!data) return null;
  const { book, cards, chapters } = data;
  if (!book) {
    return (
      <StackScreen>
        <EmptyState title="本が見つかりません" description="削除された可能性があります。" />
      </StackScreen>
    );
  }

  const reflections = cards
    .filter((c) => c.prompt && isReflection(c.prompt))
    .sort((a, b) => a.created_at - b.created_at);
  const visible = filter === 'all' ? cards : cards.filter((c) => c.type === filter);

  const changeStatus = async (status: BookStatus) => {
    setChoosingStatus(false);
    if (status === book.status) return;
    await updateBookStatus(db, bookId, status);
    await reload();
    if (status === 'finished' && reflections.length === 0) {
      Alert.alert('読了おめでとうございます', '5つの問いで、この本をふりかえりませんか？', [
        { text: 'あとで', style: 'cancel' },
        { text: 'ふりかえる', onPress: () => openReflect(bookId) },
      ]);
    }
  };

  const confirmDelete = () => {
    Alert.alert('この本を削除しますか？', 'この本のカードと復習データも一緒に削除されます。30日以内なら、設定の「最近削除した項目」から戻せます。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          await trashBook(db, bookId);
          router.back();
        },
      },
    ]);
  };

  const exportMarkdown = async () => {
    try {
      await exportBookMarkdown(db, bookId);
    } catch (e) {
      Alert.alert('書き出せませんでした', e instanceof Error ? e.message : undefined);
    }
  };

  const openChapters = () => router.push({ pathname: '/book/chapters', params: { bookId: String(bookId) } });

  const summarize = (chapter: Chapter) =>
    router.push({
      pathname: '/card/new',
      params: { bookId: String(bookId), chapterId: String(chapter.id), prompt: CHAPTER_PROMPT },
    });

  const openEdit = () => router.push({ pathname: '/book/edit', params: { id: String(bookId) } });

  // 編集・削除のような滅多に使わない操作は右上の「…」にまとめる
  const openMenu = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['本の情報を編集', 'Markdown で書き出す', 'この本を削除', 'キャンセル'],
          destructiveButtonIndex: 2,
          cancelButtonIndex: 3,
        },
        (index) => {
          if (index === 0) openEdit();
          if (index === 1) exportMarkdown();
          if (index === 2) confirmDelete();
        },
      );
    } else {
      Alert.alert(book.title, undefined, [
        { text: 'キャンセル', style: 'cancel' },
        { text: '本の情報を編集', onPress: openEdit },
        { text: 'Markdown で書き出す', onPress: exportMarkdown },
        { text: 'この本を削除', style: 'destructive', onPress: confirmDelete },
      ]);
    }
  };

  return (
    <StackScreen
      footer={
        <Button
          label="記録"
          onPress={() => router.push({ pathname: '/card/new', params: { bookId: String(bookId) } })}
        />
      }>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              onPress={openMenu}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="その他のメニュー"
              style={styles.menuButton}>
              <ThemedText style={styles.menuIcon}>•••</ThemedText>
            </Pressable>
          ),
        }}
      />

      <View style={styles.header}>
        <BookCover book={book} width={60} height={86} />
        <View style={styles.headerBody}>
          <ThemedText style={styles.title}>{book.title}</ThemedText>
          {book.author ? <ThemedText themeColor="textSecondary">{book.author}</ThemedText> : null}
          <Pressable
            onPress={() => setChoosingStatus(true)}
            accessibilityRole="button"
            accessibilityLabel={`ステータス: ${bookStatusLabel(book.status)}。タップして変更`}
            style={({ pressed }) => [styles.statusPill, { opacity: pressed ? 0.7 : 1 }]}>
            <ThemedText type="smallBold" style={styles.statusPillText}>
              {bookStatusLabel(book.status)} ▾
            </ThemedText>
          </Pressable>
        </View>
      </View>

      {/* 選択肢は画面に重ねて出すので、下の要素はずれない */}
      <OptionSheet
        visible={choosingStatus}
        title="ステータスを変更"
        options={BOOK_STATUSES}
        selected={book.status}
        onSelect={changeStatus}
        onClose={() => setChoosingStatus(false)}
      />

      <ThemedText type="small" themeColor="textSecondary">
        {metaLine(book, cards.length)}
      </ThemedText>

      {book.status === 'finished' ? (
        <Panel>
          <ThemedText type="smallBold">{REFLECTION_LABEL}</ThemedText>
          {reflections.length > 0 ? (
            reflections.map((c) => (
              <View key={c.id} style={styles.reflection}>
                <ThemedText type="small" themeColor="textSecondary">
                  {c.prompt}
                </ThemedText>
                <ThemedText>{c.body}</ThemedText>
              </View>
            ))
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              5つの問いに答えて、この本を自分の言葉でまとめましょう。
            </ThemedText>
          )}
          <Button
            small
            variant="secondary"
            label={reflections.length > 0 ? 'ふりかえりを追加' : 'ふりかえる'}
            style={styles.alignStart}
            onPress={() => openReflect(bookId)}
          />
        </Panel>
      ) : null}

      <TabsBar
        tabs={[
          { key: 'cards', label: 'カード' },
          { key: 'chapters', label: chapters.length > 0 ? `章 ${chapters.length}` : '章' },
        ]}
        selected={tab}
        onSelect={setTab}
      />

      {tab === 'chapters' ? (
        <ChapterList chapters={chapters} cards={cards} onSummarize={summarize} onEdit={openChapters} />
      ) : (
        <>
          {/* 種類の絞り込みは横スクロール（画面からはみ出さない） */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScroll}
            contentContainerStyle={styles.filters}>
            <Chip label={`すべて ${cards.length}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {CARD_TYPES.map((t) => (
              <Chip
                key={t.value}
                label={`${t.label} ${cards.filter((c) => c.type === t.value).length}`}
                color={t.color}
                selected={filter === t.value}
                onPress={() => setFilter(t.value)}
              />
            ))}
          </ScrollView>

          {visible.length === 0 ? (
            <EmptyState
              title="カードがありません"
              description="下の「記録」から、引用・気づき・疑問・実践を数秒で残せます。"
            />
          ) : (
            visible.map((card) => <CardItem key={card.id} card={card} />)
          )}
        </>
      )}
    </StackScreen>
  );
}

function openReflect(bookId: number) {
  router.push({ pathname: '/book/reflect', params: { bookId: String(bookId) } });
}

function isReflection(prompt: string) {
  return (REFLECTION_PROMPTS as readonly string[]).includes(prompt);
}

function formatDate(ms: number) {
  return new Date(ms).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' });
}

function metaLine(book: Book, cardCount: number) {
  const parts = [`カード ${cardCount}枚`];
  if (book.status === 'finished' && book.finished_at) parts.push(`${formatDate(book.finished_at)} 読了`);
  else parts.push(`${formatDate(book.created_at)} 登録`);
  return parts.join(' ・ ');
}

const styles = StyleSheet.create({
  menuButton: { paddingHorizontal: Spacing.two, paddingVertical: Spacing.one },
  menuIcon: { fontSize: 16, letterSpacing: 1, fontWeight: 700 },
  header: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-end' },
  headerBody: { flex: 1, gap: 2 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: 700 },
  statusPill: {
    alignSelf: 'flex-start',
    marginTop: Spacing.one,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ACCENT,
    backgroundColor: 'rgba(32,138,239,0.15)',
  },
  statusPillText: { color: ACCENT },
  filterScroll: { marginHorizontal: -Spacing.three, flexGrow: 0 },
  filters: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  reflection: { gap: 2 },
  alignStart: { alignSelf: 'flex-start' },
});
