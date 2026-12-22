import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CardTypeBadge } from '@/components/card-item';
import { ThemedText } from '@/components/themed-text';
import { ACCENT, EmptyState, Field, Panel } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listLinkCandidates, toggleLink, type LinkCandidateRow } from '@/db/queries';
import { groupLinkCandidates } from '@/domain/link-candidates';

/**
 * つなげるカードを選ぶリスト。押すたびに、つなぐ／外すが切り替わる（✓ がつながっている印）。
 * 「つながっている」を上に分けて見せ、そのあとに「おすすめ」「最近のカード」を並べる。
 */
export function LinkPicker({ cardId }: { cardId: number }) {
  const db = useSQLiteContext();
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<LinkCandidateRow[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const found = await listLinkCandidates(db, cardId, query);
      if (!cancelled) setRows(found);
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, cardId, query]);

  const sections = useMemo(() => groupLinkCandidates(rows ?? []), [rows]);
  const linkedCount = rows?.filter((r) => r.linked).length ?? 0;

  const toggle = async (row: LinkCandidateRow) => {
    await toggleLink(db, cardId, row.id, Boolean(row.linked));
    setRows((all) => all?.map((r) => (r.id === row.id ? { ...r, linked: r.linked ? 0 : 1 } : r)) ?? null);
  };

  return (
    <View style={styles.wrap}>
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder="本のタイトル・カードの中身で探す"
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      <ThemedText type="small" themeColor="textSecondary">
        押すと、つなぐ・外すが切り替わります（つながっているカード: {linkedCount}）
      </ThemedText>

      {rows && sections.length === 0 ? (
        <EmptyState
          title={query.trim() ? '見つかりませんでした' : 'ほかのカードがありません'}
          description={query.trim() ? '別のことばで探してみてください。' : 'カードを記録すると、ここからつなげられます。'}
        />
      ) : null}

      {sections.map((section) => (
        <View key={section.key} style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {section.title}
            {section.key === 'linked' ? ` ${section.items.length}` : ''}
          </ThemedText>
          {section.items.map((card) => (
            <Pressable
              key={card.id}
              onPress={() => toggle(card)}
              accessibilityRole="button"
              accessibilityState={{ selected: Boolean(card.linked) }}
              accessibilityLabel={`${card.linked ? 'つながりを外す' : 'つなげる'}: ${card.body}`}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <Panel style={styles.row}>
                <View style={styles.flex}>
                  <View style={styles.meta}>
                    <CardTypeBadge type={card.type} />
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.flex}>
                      『{card.book_title}』
                    </ThemedText>
                  </View>
                  <ThemedText numberOfLines={3}>{card.body}</ThemedText>
                </View>
                <View style={[styles.mark, card.linked ? styles.markOn : styles.markOff]}>
                  <ThemedText type="smallBold" style={card.linked ? styles.markOnText : undefined} themeColor={card.linked ? undefined : 'textSecondary'}>
                    {card.linked ? '✓' : '＋'}
                  </ThemedText>
                </View>
              </Panel>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  section: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.one },
  mark: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  markOn: { backgroundColor: ACCENT },
  markOff: { borderWidth: 1, borderColor: '#8888' },
  markOnText: { color: '#ffffff' },
});
