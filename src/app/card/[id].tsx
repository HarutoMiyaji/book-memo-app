import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { CardItem, CardTypeBadge } from '@/components/card-item';
import { ChapterSelect } from '@/components/chapter-select';
import { TabsBar } from '@/components/tabs-bar';
import { ThemeChips } from '@/components/theme-chips';
import { ThemePicker } from '@/components/theme-picker';
import { ThemedText } from '@/components/themed-text';
import { ACCENT, Button, Chip, Field, Panel, StackScreen } from '@/components/ui';
import { PRACTICE_REMINDER_ENABLED } from '@/constants/features';
import { Spacing } from '@/constants/theme';
import { listChapters, setCardChapter } from '@/db/chapters';
import {
  createCard,
  getCard,
  listAnsweredPrompts,
  listLinkedCards,
  listRelatedCandidates,
  setPracticeAt,
  starCard,
  unlinkCards,
  unstarCard,
} from '@/db/queries';
import { listCardThemes, listThemes, setCardThemes } from '@/db/themes';
import { trashCard } from '@/db/trash';
import { useDbQuery } from '@/hooks/use-db-query';
import { PRACTICE_OPTIONS, practiceDateFromNow, practiceLabelFromNow, practiceOptionOfNow, type PracticeOption } from '@/domain/practice';
import { rankRelated } from '@/domain/related';
import { withThemeDraft } from '@/domain/themes';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { ensureNotificationPermission, syncPracticeNotifications } from '@/lib/practice-reminder';
import { PROMPTS, type Prompt } from '@/lib/prompts';

export default function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cardId = Number(id);
  const { data, reload, db } = useDbQuery(async (db) => {
    const card = await getCard(db, cardId);
    return {
      card,
      chapters: card ? await listChapters(db, card.book_id) : [],
      links: await listLinkedCards(db, cardId),
      answered: await listAnsweredPrompts(db, cardId),
      cardThemes: await listCardThemes(db, cardId),
      related: card ? await listRelatedCandidates(db, cardId, card.book_id) : [],
      knownThemes: (await listThemes(db)).slice(0, 12).map((t) => t.name),
    };
  });
  const [activePrompt, setActivePrompt] = useState<Prompt | null>(null);
  const [answer, setAnswer] = useState('');
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [editingThemes, setEditingThemes] = useState(false);
  const [themeDraft, setThemeDraft] = useState<string[]>([]);
  const [themeText, setThemeText] = useState('');
  const once = useSingleFlight();
  const [tab, setTab] = useState<'deepen' | 'links' | 'review'>('deepen');
  const [editingLinks, setEditingLinks] = useState(false);
  if (!data) return null;
  const { card, chapters, links, answered, cardThemes, related, knownThemes } = data;
  if (!card) {
    return (
      <StackScreen>
        <ThemedText themeColor="textSecondary">カードが見つかりません。</ThemedText>
      </StackScreen>
    );
  }

  // 同じ問いは繰り返さない。スキップした問いもこの画面では出さない
  const prompts = PROMPTS[card.type].filter((p) => !answered.has(p.text) && !skipped.has(p.text));

  // 別の本のカードで、同じテーマに入っているもの（すでにつながっているものは除く）
  const suggestions = rankRelated(related, new Set(links.map((l) => l.id)), 50);

  // 実践カード: 「試す日」を決めると、その日に「試してみた？」と尋ねる
  const choosePractice = async (option: PracticeOption | null) => {
    await setPracticeAt(db, cardId, option ? practiceDateFromNow(option) : null);
    if (option) await ensureNotificationPermission();
    await syncPracticeNotifications(db);
    await reload();
  };

  const confirmUnlink = (otherId: number) => {
    Alert.alert('つながりを外しますか？', 'カード自体は消えません。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '外す',
        onPress: async () => {
          await unlinkCards(db, cardId, otherId);
          if (links.length <= 1) setEditingLinks(false);
          await reload();
        },
      },
    ]);
  };

  const setStarred = async (value: boolean) => {
    if (value) await starCard(db, cardId);
    else await unstarCard(db, cardId);
    await reload();
  };

  const openEdit = () => router.push({ pathname: '/card/edit', params: { id: String(cardId) } });

  const startThemeEdit = () => {
    setThemeDraft(cardThemes.map((t) => t.name));
    setThemeText('');
    setEditingThemes(true);
  };

  const saveThemes = async () => {
    await setCardThemes(db, cardId, withThemeDraft(themeDraft, themeText));
    setEditingThemes(false);
    await reload();
  };

  const openPrompt = (p: Prompt) => {
    const open = () => {
      setActivePrompt(p);
      setAnswer('');
    };
    if (!answer.trim()) return open();
    Alert.alert('書きかけの答えを捨てますか？', undefined, [
      { text: '書き続ける', style: 'cancel' },
      { text: '捨てる', style: 'destructive', onPress: open },
    ]);
  };

  const closePrompt = () => {
    setActivePrompt(null);
    setAnswer('');
  };

  const skipPrompt = (p: Prompt) => setSkipped((s) => new Set(s).add(p.text));

  const saveAnswer = async () => {
    if (!activePrompt || !answer.trim()) return;
    await createCard(db, {
      bookId: card.book_id,
      type: activePrompt.answerType,
      body: answer.trim(),
      page: card.page,
      chapterId: card.chapter_id,
      prompt: activePrompt.text,
      linkFrom: { cardId, label: activePrompt.label },
    });
    setActivePrompt(null);
    setAnswer('');
    await reload();
  };

  const confirmDelete = () => {
    Alert.alert('このカードを削除しますか？', '復習データとつながりも一緒に削除されます。30日以内なら、設定の「最近削除した項目」から戻せます。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          await trashCard(db, cardId);
          router.back();
        },
      },
    ]);
  };

  // 編集・削除は右上の「…」にまとめる
  const openMenu = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['編集', 'このカードを削除', 'キャンセル'], destructiveButtonIndex: 1, cancelButtonIndex: 2 },
        (index) => {
          if (index === 0) openEdit();
          if (index === 1) confirmDelete();
        },
      );
    } else {
      Alert.alert('カード', undefined, [
        { text: 'キャンセル', style: 'cancel' },
        { text: '編集', onPress: openEdit },
        { text: '削除', style: 'destructive', onPress: confirmDelete },
      ]);
    }
  };

  // ---- 画面のパーツ（3つの案で組み合わせを変える） ----

  const header = (
    <Panel style={styles.cardPanel}>
      <View style={styles.meta}>
        <CardTypeBadge type={card.type} />
        <ThemedText type="small" themeColor="textSecondary">
          {[card.page != null ? `p.${card.page}` : null, formatDate(card.created_at)].filter(Boolean).join(' ・ ')}
        </ThemedText>
        <View style={styles.flex} />
        <Pressable onPress={openEdit} hitSlop={8} accessibilityRole="button">
          <ThemedText type="linkPrimary">編集</ThemedText>
        </Pressable>
      </View>
      {chapters.length > 0 ? (
        <ChapterSelect
          chapters={chapters}
          value={card.chapter_id}
          onChange={async (chapterId) => {
            await setCardChapter(db, cardId, chapterId);
            await reload();
          }}
        />
      ) : null}
      {/* 検索やテーマから開いたときも、本の画面へ行けるようにする */}
      <Pressable
        onPress={() => router.dismissTo({ pathname: '/book/[id]', params: { id: String(card.book_id) } })}
        hitSlop={8}
        accessibilityRole="link">
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          『{card.book_title}』 ›
        </ThemedText>
      </Pressable>
      {card.prompt ? (
        <ThemedText type="small" themeColor="textSecondary">
          Q. {card.prompt}
        </ThemedText>
      ) : null}
      <Pressable onPress={openEdit} accessibilityRole="button" accessibilityHint="タップしてカードを編集">
        <ThemedText style={[styles.body, card.type === 'quote' && styles.quote]}>
          {card.type === 'quote' ? `「${card.body}」` : card.body}
        </ThemedText>
      </Pressable>
    </Panel>
  );

  const themesBlock = editingThemes ? (
    <Panel>
      <ThemedText type="smallBold" themeColor="textSecondary">
        テーマ
      </ThemedText>
      <ThemePicker
        selected={themeDraft}
        known={knownThemes}
        onChange={setThemeDraft}
        draft={themeText}
        onDraftChange={setThemeText}
      />
      <View style={styles.row}>
        <Button small label="保存" onPress={saveThemes} />
        <Button small variant="secondary" label="キャンセル" onPress={() => setEditingThemes(false)} />
      </View>
    </Panel>
  ) : (
    <View style={styles.tagRow}>
      <View style={styles.flex}>
        <ThemeChips themes={cardThemes} />
      </View>
      <Pressable onPress={startThemeEdit} hitSlop={8} accessibilityRole="button">
        <ThemedText type="linkPrimary">{cardThemes.length > 0 ? 'テーマを編集' : '＋ テーマに入れる'}</ThemedText>
      </Pressable>
    </View>
  );

  const reviewPanel = (
    <Panel style={styles.reviewRow}>
      <View style={styles.flex}>
        <ThemedText type="smallBold">復習に出す</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          忘れかけたころに「復習」タブで出題されます
        </ThemedText>
      </View>
      <Switch
        value={card.starred === 1}
        onValueChange={setStarred}
        trackColor={{ true: ACCENT }}
        accessibilityLabel="復習に出す"
      />
    </Panel>
  );

  const practicePanel =
    PRACTICE_REMINDER_ENABLED && card.type === 'action' ? (
      <Panel>
        <ThemedText type="smallBold">いつ試す？</ThemedText>
        {card.practice_at != null ? (
          <ThemedText type="smallBold" style={styles.practiceSet}>
            {formatPracticeDate(card.practice_at)}（{practiceLabelFromNow(card.practice_at)}）の朝9時に「試してみた？」と尋ねます
          </ThemedText>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            日を決めると、その日に「試してみた？」と尋ねます（決めていません）
          </ThemedText>
        )}
        <View style={styles.row}>
          {PRACTICE_OPTIONS.map((o) => {
            const selected = practiceOptionOfNow(card.practice_at) === o.value;
            return (
              <Chip
                key={o.value}
                label={o.label}
                selected={selected}
                onPress={() => choosePractice(selected ? null : o.value)}
              />
            );
          })}
        </View>
        {card.practice_at != null ? (
          <Button small variant="secondary" label="日を決めない" style={styles.alignStart} onPress={() => choosePractice(null)} />
        ) : null}
      </Panel>
    ) : null;

  const answerPanel = activePrompt ? (
    <Panel>
      <ThemedText type="smallBold">{activePrompt.text}</ThemedText>
      <Field value={answer} onChangeText={setAnswer} multiline autoFocus placeholder="答えを書く" />
      <View style={styles.row}>
        <Button small label="保存" onPress={() => once(saveAnswer)} disabled={!answer.trim()} />
        <Button small variant="secondary" label="やめる" onPress={closePrompt} />
      </View>
    </Panel>
  ) : null;

  // 問いの一覧（縦）。答え中の問いは、その場で入力欄に変わる
  const promptsList = (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        問いに答えると、このカードにつながる新しいカードになります。
      </ThemedText>
      {prompts.map((p) =>
        activePrompt?.text === p.text ? (
          <View key={p.text}>{answerPanel}</View>
        ) : (
          <Panel key={p.text} style={styles.promptRow}>
            <Pressable style={styles.promptText} onPress={() => openPrompt(p)} accessibilityRole="button" accessibilityHint="タップして答える">
              <ThemedText style={styles.flex}>{p.text}</ThemedText>
              <ThemedText themeColor="textSecondary">›</ThemedText>
            </Pressable>
            <Pressable
              hitSlop={6}
              onPress={() => skipPrompt(p)}
              accessibilityRole="button"
              accessibilityLabel={`「${p.text}」をスキップ`}
              style={styles.skip}>
              <ThemedText type="small" themeColor="textSecondary">
                ✕
              </ThemedText>
            </Pressable>
          </Panel>
        ),
      )}
    </>
  );

  // 「もしかして関連？」と「カードをつなげる」への入口（「つながり」タブの先頭に並べる）
  const linkActions = (
    <View style={styles.row}>
      <Button
        small
        variant="secondary"
        style={styles.flex}
        label={suggestions.length > 0 ? `もしかして関連？ ${suggestions.length}` : 'もしかして関連？'}
        onPress={() => router.push({ pathname: '/card/related', params: { id: String(cardId) } })}
      />
      <Button
        small
        variant="secondary"
        style={styles.flex}
        label="カードをつなげる"
        onPress={() => router.push({ pathname: '/card/link', params: { id: String(cardId) } })}
      />
    </View>
  );

  // つながっているカードの一覧。「編集」を押しているあいだだけ、各カードに「外す」を出す
  const linksList = (
    <>
      <View style={styles.linksHeader}>
        <ThemedText type="smallBold" themeColor="textSecondary" style={styles.flex}>
          つながっているカード（{links.length}）
        </ThemedText>
        <Pressable onPress={() => setEditingLinks((v) => !v)} hitSlop={8} accessibilityRole="button">
          <ThemedText type="linkPrimary">{editingLinks ? '完了' : '編集'}</ThemedText>
        </Pressable>
      </View>
      {links.map((l) => (
        <View key={`${l.direction}-${l.id}`} style={styles.suggestion}>
          <CardItem card={l} label={l.direction === 'from' ? (l.label ?? '関連') : `${l.label ?? '関連'}の元`} />
          {editingLinks ? (
            <Button small variant="danger" label="つながりを外す" style={styles.alignStart} onPress={() => confirmUnlink(l.id)} />
          ) : null}
        </View>
      ))}
    </>
  );

  // 「深める／つながり／復習」をタブで切り替える（1画面に1つの役割だけ出す）
  const body = (
    <>
      {header}
      {themesBlock}
      <TabsBar
        tabs={[
          { key: 'deepen', label: '深める' },
          { key: 'links', label: links.length > 0 ? `つながり ${links.length}` : 'つながり' },
          { key: 'review', label: '復習' },
        ]}
        selected={tab}
        onSelect={setTab}
      />
      {tab === 'deepen' ? (
        <>
          {practicePanel}
          {prompts.length > 0 || activePrompt ? (
            promptsList
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              すべての問いに答えました。
            </ThemedText>
          )}
        </>
      ) : null}
      {tab === 'links' ? (
        <>
          {linkActions}
          {links.length > 0 ? (
            linksList
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              まだつながっているカードはありません。
            </ThemedText>
          )}
        </>
      ) : null}
      {tab === 'review' ? reviewPanel : null}
    </>
  );

  return (
    <StackScreen>
      <Stack.Screen
        options={{
          title: card.book_title,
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

      {body}

    </StackScreen>
  );
}

function formatPracticeDate(ms: number) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function formatDate(ms: number) {
  return new Date(ms).toLocaleDateString('ja-JP');
}

const styles = StyleSheet.create({
  menuButton: { paddingHorizontal: Spacing.two, paddingVertical: Spacing.one },
  menuIcon: { fontSize: 16, letterSpacing: 1, fontWeight: 700 },
  cardPanel: { padding: Spacing.three, gap: Spacing.two },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  body: { fontSize: 20, lineHeight: 30 },
  quote: { fontStyle: 'italic' },
  row: { flexDirection: 'row', gap: Spacing.two },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1, gap: 2 },
  suggestion: { gap: Spacing.two },
  linksHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  alignStart: { alignSelf: 'flex-start' },
  practiceSet: { color: ACCENT },
  promptRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 0, paddingRight: 0 },
  promptText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    gap: Spacing.two,
  },
  skip: { width: 44, height: 52, alignItems: 'center', justifyContent: 'center' },
});
