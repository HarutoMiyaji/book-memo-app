import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { CardItem, CardTypeBadge } from '@/components/card-item';
import { ThemeChips } from '@/components/theme-chips';
import { ThemePicker } from '@/components/theme-picker';
import { ThemedText } from '@/components/themed-text';
import { ACCENT, Button, Chip, Field, Panel, Section, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  createCard,
  getCard,
  linkCards,
  listAnsweredPrompts,
  listLinkedCards,
  listRelatedCandidates,
  setPracticeAt,
  starCard,
  unlinkCards,
  unstarCard,
  updateCardBody,
} from '@/db/queries';
import { listCardThemes, listThemes, setCardThemes } from '@/db/themes';
import { trashCard } from '@/db/trash';
import { useDbQuery } from '@/hooks/use-db-query';
import { PRACTICE_OPTIONS, practiceDateFromNow, practiceLabelFromNow, type PracticeOption } from '@/domain/practice';
import { rankRelated } from '@/domain/related';
import { ensureNotificationPermission, syncPracticeNotifications } from '@/lib/practice-reminder';
import { PROMPTS, type Prompt } from '@/lib/prompts';

export default function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cardId = Number(id);
  const { data, reload, db } = useDbQuery(async (db) => {
    const card = await getCard(db, cardId);
    return {
      card,
      links: await listLinkedCards(db, cardId),
      answered: await listAnsweredPrompts(db, cardId),
      cardThemes: await listCardThemes(db, cardId),
      related: card ? await listRelatedCandidates(db, cardId, card.book_id) : [],
      knownThemes: (await listThemes(db)).slice(0, 12).map((t) => t.name),
    };
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [activePrompt, setActivePrompt] = useState<Prompt | null>(null);
  const [answer, setAnswer] = useState('');
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [editingThemes, setEditingThemes] = useState(false);
  const [themeDraft, setThemeDraft] = useState<string[]>([]);

  if (!data) return null;
  const { card, links, answered, cardThemes, related, knownThemes } = data;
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
  const suggestions = rankRelated(related, new Set(links.map((l) => l.id)));

  const connect = async (toId: number) => {
    await linkCards(db, cardId, toId, '関連');
    await reload();
  };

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

  const startEdit = () => {
    setDraft(card.body);
    setEditing(true);
  };

  const saveEdit = async () => {
    if (!draft.trim()) return;
    await updateCardBody(db, cardId, draft.trim());
    setEditing(false);
    await reload();
  };

  const startThemeEdit = () => {
    setThemeDraft(cardThemes.map((t) => t.name));
    setEditingThemes(true);
  };

  const saveThemes = async () => {
    await setCardThemes(db, cardId, themeDraft);
    setEditingThemes(false);
    await reload();
  };

  const saveAnswer = async () => {
    if (!activePrompt || !answer.trim()) return;
    await createCard(db, {
      bookId: card.book_id,
      type: activePrompt.answerType,
      body: answer.trim(),
      page: card.page,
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
          if (index === 0) startEdit();
          if (index === 1) confirmDelete();
        },
      );
    } else {
      Alert.alert('カード', undefined, [
        { text: 'キャンセル', style: 'cancel' },
        { text: '編集', onPress: startEdit },
        { text: '削除', style: 'destructive', onPress: confirmDelete },
      ]);
    }
  };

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

      {/* カード本体: 種類・ページ・日付を1行にまとめ、本文を大きく */}
      <Panel style={styles.cardPanel}>
        <View style={styles.meta}>
          <CardTypeBadge type={card.type} />
          <ThemedText type="small" themeColor="textSecondary">
            {[card.page != null ? `p.${card.page}` : null, formatDate(card.created_at)]
              .filter(Boolean)
              .join(' ・ ')}
          </ThemedText>
        </View>
        {card.prompt ? (
          <ThemedText type="small" themeColor="textSecondary">
            Q. {card.prompt}
          </ThemedText>
        ) : null}
        {editing ? (
          <>
            <Field value={draft} onChangeText={setDraft} multiline autoFocus />
            <View style={styles.row}>
              <Button small label="保存" onPress={saveEdit} disabled={!draft.trim()} />
              <Button small variant="secondary" label="キャンセル" onPress={() => setEditing(false)} />
            </View>
          </>
        ) : (
          <Pressable onPress={startEdit} accessibilityRole="button" accessibilityHint="タップして本文を編集">
            <ThemedText style={[styles.body, card.type === 'quote' && styles.quote]}>
              {card.type === 'quote' ? `「${card.body}」` : card.body}
            </ThemedText>
          </Pressable>
        )}
      </Panel>

      {/* テーマ */}
      {editingThemes ? (
        <Panel>
          <ThemedText type="smallBold" themeColor="textSecondary">
            テーマ
          </ThemedText>
          <ThemePicker selected={themeDraft} known={knownThemes} onChange={setThemeDraft} />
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
      )}

      {/* 復習: スイッチ1つで切り替え */}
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

      {card.type === 'action' ? (
        <Panel>
          <ThemedText type="smallBold">いつ試す？</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {card.practice_at != null
              ? `${practiceLabelFromNow(card.practice_at)}に、試してみたか尋ねます`
              : '日を決めると、その日に「試してみた？」と尋ねます'}
          </ThemedText>
          <View style={styles.row}>
            {PRACTICE_OPTIONS.map((o) => (
              <Chip key={o.value} label={o.label} selected={false} onPress={() => choosePractice(o.value)} />
            ))}
          </View>
          {card.practice_at != null ? (
            <Button
              small
              variant="secondary"
              label="取り消す"
              style={styles.alignStart}
              onPress={() => choosePractice(null)}
            />
          ) : null}
        </Panel>
      ) : null}

      {prompts.length > 0 ? (
        <Section title="考えを深める">
          <ThemedText type="small" themeColor="textSecondary">
            問いに答えると、このカードにつながる新しいカードになります。
          </ThemedText>
          {prompts.map((p) =>
            activePrompt?.text === p.text ? (
              <Panel key={p.text}>
                <ThemedText type="smallBold">{p.text}</ThemedText>
                <Field value={answer} onChangeText={setAnswer} multiline autoFocus placeholder="答えを書く" />
                <View style={styles.row}>
                  <Button small label="保存" onPress={saveAnswer} disabled={!answer.trim()} />
                  <Button
                    small
                    variant="secondary"
                    label="やめる"
                    onPress={() => {
                      setActivePrompt(null);
                      setAnswer('');
                    }}
                  />
                </View>
              </Panel>
            ) : (
              <Panel key={p.text} style={styles.promptRow}>
                <Pressable
                  style={styles.promptText}
                  onPress={() => {
                    setActivePrompt(p);
                    setAnswer('');
                  }}
                  accessibilityRole="button"
                  accessibilityHint="タップして答える">
                  <ThemedText style={styles.flex}>{p.text}</ThemedText>
                  <ThemedText themeColor="textSecondary">›</ThemedText>
                </Pressable>
                <Pressable
                  hitSlop={6}
                  onPress={() => setSkipped((s) => new Set(s).add(p.text))}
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
        </Section>
      ) : null}

      {suggestions.length > 0 ? (
        <Section title="もしかして関連？">
          <ThemedText type="small" themeColor="textSecondary">
            同じテーマに入っている、別の本のカードです。
          </ThemedText>
          {suggestions.map((s) => (
            <View key={s.id} style={styles.suggestion}>
              <CardItem card={s} showBook />
              <Button
                small
                variant="secondary"
                label="このカードとつなげる"
                style={styles.alignStart}
                onPress={() => connect(s.id)}
              />
            </View>
          ))}
        </Section>
      ) : null}

      <Section title={links.length > 0 ? `つながっているカード（${links.length}）` : 'つながっているカード'}>
        {links.map((l) => (
          <View key={`${l.direction}-${l.id}`} style={styles.suggestion}>
            <CardItem
              card={l}
              label={l.direction === 'from' ? (l.label ?? '関連') : `${l.label ?? '関連'}の元`}
            />
            <Pressable
              onPress={() => confirmUnlink(l.id)}
              hitSlop={8}
              accessibilityRole="button"
              style={styles.alignStart}>
              <ThemedText type="small" themeColor="textSecondary">
                つながりを外す
              </ThemedText>
            </Pressable>
          </View>
        ))}
        <Button
          small
          variant="secondary"
          label="カードをつなげる"
          style={styles.alignStart}
          onPress={() => router.push({ pathname: '/card/link', params: { id: String(cardId) } })}
        />
      </Section>
    </StackScreen>
  );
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
  alignStart: { alignSelf: 'flex-start' },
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
