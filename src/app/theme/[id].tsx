import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { CardFace, CardItem } from '@/components/card-item';
import { ThemedText } from '@/components/themed-text';
import { ACCENT, Button, EmptyState, Field, Panel, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  answeredPairs,
  deleteCompare,
  getTheme,
  listCompares,
  listThemeCards,
  removeCardFromTheme,
  saveCompare,
  type ThemeCompare,
} from '@/db/themes';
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
  const { data, reload, db } = useDbQuery(async (db) => ({
    theme: await getTheme(db, id),
    cards: await listThemeCards(db, id),
    compares: await listCompares(db, id),
  }));

  if (!data) return <StackScreen>{null}</StackScreen>;
  const { theme, cards, compares } = data;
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

  const remove = (card: CardRow) =>
    Alert.alert('このカードをテーマから外しますか？', 'カード自体は消えません。比べた答えは消えます。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '外す',
        style: 'destructive',
        onPress: async () => {
          await removeCardFromTheme(db, id, card.id);
          await reload();
        },
      },
    ]);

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
    <StackScreen>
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
        onChange={setTab}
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
          {cards.map((card) => (
            <View key={card.id} style={styles.cardBlock}>
              <CardItem card={card} showBook />
              <Pressable
                onPress={() => remove(card)}
                accessibilityRole="button"
                hitSlop={8}
                style={({ pressed }) => [styles.removeButton, { opacity: pressed ? 0.6 : 1 }]}>
                <ThemedText type="small" themeColor="textSecondary">
                  テーマから外す
                </ThemedText>
              </Pressable>
            </View>
          ))}
          <Button
            variant="secondary"
            label="＋ カードを追加"
            onPress={() => router.push({ pathname: '/theme/add', params: { id: String(id) } })}
          />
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
      <View style={styles.quoteGroup}>
        <CardFace card={a} showBook showThemes={false} />
      </View>
      <ThemedText type="small" themeColor="textSecondary" style={styles.versus}>
        と
      </ThemedText>
      <View style={styles.quoteGroup}>
        <CardFace card={b} showBook showThemes={false} />
      </View>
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
  cardBlock: { gap: Spacing.one },
  removeButton: { alignSelf: 'flex-end', paddingHorizontal: Spacing.two, paddingVertical: Spacing.one },
  quoteGroup: { gap: Spacing.two },
  versus: { textAlign: 'center' },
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
