import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { CardFace, CardItem } from '@/components/card-item';
import { OptionSheet } from '@/components/option-sheet';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACCENT, Button, EmptyState, Field, Panel, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  answeredPairs,
  deleteCompare,
  getTheme,
  listCompares,
  listThemeCards,
  listThemes,
  moveCardsToTheme,
  removeCardsFromTheme,
  saveCompare,
  type ThemeCompare,
} from '@/db/themes';
import { trashCard } from '@/db/trash';
import type { CardRow } from '@/db/types';
import { pendingComparisons, VERDICT_LABELS, type Verdict } from '@/domain/themes';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';

type Tab = 'cards' | 'think' | 'done';

/** テーマの中身: 自分のまとめ・考えてみよう（同じ？違う？）・入れたカード・比べたこと */
export default function ThemeScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const [skipped, setSkipped] = useState(0);
  const [tab, setTab] = useState<Tab>('cards');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [moving, setMoving] = useState(false);
  const { data, reload, db } = useDbQuery(async (db) => ({
    theme: await getTheme(db, id),
    cards: await listThemeCards(db, id),
    compares: await listCompares(db, id),
    themes: await listThemes(db),
  }));

  if (!data) return <StackScreen>{null}</StackScreen>;
  const { theme, cards, compares, themes } = data;
  if (!theme) {
    return (
      <StackScreen>
        <EmptyState title="テーマが見つかりません" description="削除されたか、まだ読み込めていません。" />
      </StackScreen>
    );
  }

  const pending = pendingComparisons(cards, answeredPairs(compares));
  const current = pending.length > 0 ? pending[skipped % pending.length] : null;
  const byId = new Map(cards.map((c) => [c.id, c]));

  const answer = async (a: CardRow, b: CardRow, verdict: Verdict, note: string) => {
    await saveCompare(db, id, a.id, b.id, verdict, note);
    await reload();
  };

  const stopSelecting = () => {
    setSelecting(false);
    setSelected([]);
  };
  const toggle = (cardId: number) =>
    setSelected((s) => (s.includes(cardId) ? s.filter((x) => x !== cardId) : [...s, cardId]));
  const selectedCount = selected.length;

  const detach = () =>
    Alert.alert(`${selectedCount}件をテーマから外しますか？`, 'カード自体は消えません。比べた答えは消えます。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '外す',
        style: 'destructive',
        onPress: async () => {
          await removeCardsFromTheme(db, id, selected);
          stopSelecting();
          await reload();
        },
      },
    ]);

  const destroy = () =>
    Alert.alert(`${selectedCount}件のカードを削除しますか？`, '「最近削除した項目」に移り、30日間は戻せます。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          for (const cardId of selected) await trashCard(db, cardId);
          stopSelecting();
          await reload();
        },
      },
    ]);

  const moveTo = async (toId: number) => {
    setMoving(false);
    await moveCardsToTheme(db, id, toId, selected);
    stopSelecting();
    await reload();
  };

  const undo = (c: ThemeCompare) =>
    Alert.alert('答えを取り消しますか？', 'もう一度考え直せます。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '取り消す',
        style: 'destructive',
        onPress: async () => {
          await deleteCompare(db, c.id);
          await reload();
        },
      },
    ]);

  return (
    <StackScreen
      footer={
        selecting && tab === 'cards' ? (
          <View style={styles.actionBar}>
            <Button
              style={styles.flex}
              variant="secondary"
              label="外す"
              onPress={detach}
              disabled={selectedCount === 0}
            />
            <Button style={styles.flex} label="移す" onPress={() => setMoving(true)} disabled={selectedCount === 0} />
            <Button
              style={styles.flex}
              variant="danger"
              label="削除"
              onPress={destroy}
              disabled={selectedCount === 0}
            />
          </View>
        ) : undefined
      }>
      <OptionSheet
        visible={moving}
        title={`${selectedCount}件を移すテーマ`}
        options={themes.filter((th) => th.id !== id).map((th) => ({ value: String(th.id), label: th.name }))}
        onSelect={(v) => moveTo(Number(v))}
        onClose={() => setMoving(false)}
      />
      <Stack.Screen
        options={{
          title: theme.name,
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/theme/edit', params: { id: String(id) } })}
              accessibilityRole="button"
              hitSlop={8}>
              <ThemedText>編集</ThemedText>
            </Pressable>
          ),
        }}
      />

      <Pressable
        onPress={() => router.push({ pathname: '/theme/edit', params: { id: String(id) } })}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <Panel>
          <View style={styles.meta}>
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.flex}>
              このテーマの考えをまとめる
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {theme.summary ? '編集' : '書く'} ›
            </ThemedText>
          </View>
          {theme.summary ? (
            <ThemedText>{theme.summary}</ThemedText>
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              複数の本のカードを見て気づいたこと、このテーマについての自分の結論を、ここに書いておけます。
            </ThemedText>
          )}
        </Panel>
      </Pressable>

      <Tabs
        value={tab}
        onChange={(next) => {
          stopSelecting();
          setTab(next);
        }}
        items={[
          { key: 'cards', label: `カード ${cards.length}` },
          { key: 'think', label: '考えてみよう', badge: pending.length },
          { key: 'done', label: `比べたこと ${compares.length}` },
        ]}
      />

      {tab === 'cards' ? (
        <>
          {cards.length === 0 ? (
            <EmptyState
              title="カードを入れよう"
              description="別の本のカードを入れると、「考えてみよう」で「この2つの主張は同じ？違う？」と問いかけます。"
            />
          ) : null}
          {cards.length > 0 ? (
            <View style={styles.selectRow}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {selecting ? `${selectedCount}件を選択中` : ''}
              </ThemedText>
              <Pressable
                onPress={() => (selecting ? stopSelecting() : setSelecting(true))}
                accessibilityRole="button"
                hitSlop={8}>
                <ThemedText style={styles.selectLabel}>{selecting ? '完了' : '選択'}</ThemedText>
              </Pressable>
            </View>
          ) : null}
          {cards.map((card) =>
            selecting ? (
              <Pressable
                key={card.id}
                onPress={() => toggle(card.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected.includes(card.id) }}
                style={[styles.pick, selected.includes(card.id) && styles.picked]}>
                <View style={[styles.check, selected.includes(card.id) && styles.checkOn]}>
                  {selected.includes(card.id) ? <ThemedText style={styles.checkMark}>✓</ThemedText> : null}
                </View>
                <View style={styles.flex} pointerEvents="none">
                  <CardItem card={card} showBook />
                </View>
              </Pressable>
            ) : (
              <CardItem key={card.id} card={card} showBook />
            ),
          )}
          {!selecting ? (
            <Button
              variant="secondary"
              label="＋ カードを追加"
              onPress={() => router.push({ pathname: '/theme/add', params: { id: String(id) } })}
            />
          ) : null}
        </>
      ) : null}

      {tab === 'think' ? (
        current ? (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              あと{pending.length}組
            </ThemedText>
            <CompareQuestion
              key={`${current[0].id}-${current[1].id}`}
              a={byId.get(current[0].id)!}
              b={byId.get(current[1].id)!}
              canSkip={pending.length > 1}
              onAnswer={answer}
              onSkip={() => setSkipped((n) => n + 1)}
            />
          </>
        ) : (
          <EmptyState
            title="いま考える組はありません"
            description="別の本のカードを2枚以上入れると、「同じ？違う？」と問いかけます。"
          />
        )
      ) : null}

      {tab === 'done' ? (
        compares.length === 0 ? (
          <EmptyState title="まだ比べていません" description="「考えてみよう」で答えると、ここに残ります。" />
        ) : (
          compares.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => undo(c)}
              accessibilityRole="button"
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <Panel>
                <ThemedText type="smallBold">{VERDICT_LABELS[c.verdict]}</ThemedText>
                <ThemedText type="small" numberOfLines={2}>
                  {c.a_body}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  『{c.a_book}』
                </ThemedText>
                <ThemedText type="small" numberOfLines={2}>
                  {c.b_body}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  『{c.b_book}』
                </ThemedText>
                {c.note ? <ThemedText>メモ: {c.note}</ThemedText> : null}
              </Panel>
            </Pressable>
          ))
        )
      ) : null}
    </StackScreen>
  );
}

/** 画面内の切り替え（カード／考えてみよう／比べたこと）。未回答があれば赤いバッジを出す */
function Tabs({
  value,
  onChange,
  items,
}: {
  value: Tab;
  onChange: (tab: Tab) => void;
  items: { key: Tab; label: string; badge?: number }[];
}) {
  const theme = useTheme();
  return (
    <View style={[styles.tabs, { backgroundColor: theme.backgroundElement }]}>
      {items.map((item) => {
        const on = item.key === value;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && { backgroundColor: ACCENT }]}>
            <ThemedText type="small" style={on ? styles.tabOn : undefined} numberOfLines={1}>
              {item.label}
            </ThemedText>
            {item.badge ? (
              <View style={styles.badge}>
                <ThemedText type="smallBold" style={styles.badgeText}>
                  {item.badge}
                </ThemedText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** 別の本の2枚のカードについて「同じ？違う？」と問いかける */
function CompareQuestion({
  a,
  b,
  canSkip,
  onAnswer,
  onSkip,
}: {
  a: CardRow;
  b: CardRow;
  canSkip: boolean;
  onAnswer: (a: CardRow, b: CardRow, verdict: Verdict, note: string) => void;
  onSkip: () => void;
}) {
  const [note, setNote] = useState('');
  return (
    <Panel>
      <ThemedText type="smallBold">この2つの主張は同じ？違う？</ThemedText>
      <ThemedView type="backgroundSelected" style={styles.quoteGroup}>
        <CardFace card={a} showBook showThemes={false} />
      </ThemedView>
      <ThemedText type="small" themeColor="textSecondary" style={styles.versus}>
        と
      </ThemedText>
      <ThemedView type="backgroundSelected" style={styles.quoteGroup}>
        <CardFace card={b} showBook showThemes={false} />
      </ThemedView>
      <Field value={note} onChangeText={setNote} placeholder="一言メモ（なくてもよい）" returnKeyType="done" />
      <View style={styles.buttons}>
        <Button style={styles.flex} label={VERDICT_LABELS.same} onPress={() => onAnswer(a, b, 'same', note)} />
        <Button style={styles.flex} label={VERDICT_LABELS.different} onPress={() => onAnswer(a, b, 'different', note)} />
      </View>
      {canSkip ? <Button variant="secondary" small label="あとで考える" onPress={onSkip} /> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  quoteGroup: { gap: Spacing.two, borderRadius: 12, padding: Spacing.two + 2 },
  versus: { textAlign: 'center' },
  actionBar: { flexDirection: 'row', gap: Spacing.two },
  selectRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 },
  selectLabel: { color: ACCENT, fontWeight: '700' },
  pick: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: 16, borderWidth: 2, borderColor: 'transparent' },
  picked: { borderColor: ACCENT },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#8a8a8f', alignItems: 'center', justifyContent: 'center', marginLeft: Spacing.one },
  checkOn: { backgroundColor: ACCENT, borderColor: ACCENT },
  checkMark: { color: '#ffffff', fontSize: 13, lineHeight: 16, fontWeight: '700' },
  tabs: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 2 },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 10,
    paddingVertical: Spacing.two,
    paddingHorizontal: 4,
  },
  tabOn: { color: '#ffffff', fontWeight: '700' },
  badge: { backgroundColor: '#E5484D', borderRadius: 999, minWidth: 18, paddingHorizontal: 5, alignItems: 'center' },
  badgeText: { color: '#ffffff', fontSize: 11, lineHeight: 16 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  buttons: { flexDirection: 'row', gap: Spacing.two },
});
