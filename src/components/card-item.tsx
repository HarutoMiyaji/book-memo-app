import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { cardTypeInfo, type CardRow } from '@/db/types';
import { splitThemes } from '@/domain/themes';
import { useTheme } from '@/hooks/use-theme';

export function CardTypeBadge({ type }: { type: CardRow['type'] }) {
  const info = cardTypeInfo(type);
  return (
    <View style={[styles.badge, { backgroundColor: info.color }]}>
      <ThemedText type="smallBold" style={styles.badgeText}>
        {info.label}
      </ThemedText>
    </View>
  );
}

/**
 * カードの中身（上から「本のタイトル・ページ」→「自分が書いた内容（くぼんだ枠で包む）」→
 * 区切り線の下に「種類」と「テーマ」）。カード一覧と、テーマの「同じ？違う？」で共通に使う。
 */
export function CardFace({
  card,
  showBook,
  showThemes = true,
  label,
}: {
  card: CardRow;
  showBook?: boolean;
  showThemes?: boolean;
  label?: string | null;
}) {
  const theme = useTheme();
  const info = cardTypeInfo(card.type);
  const themes = showThemes ? splitThemes(card.themes) : [];
  const hasHeader = showBook || card.page != null || Boolean(card.starred);
  return (
    <>
      {hasHeader ? (
        <View style={styles.header}>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2} style={styles.flex}>
            {showBook ? <ThemedText type="smallBold">『{card.book_title}』</ThemedText> : null}
            {showBook && card.page != null ? ' ・ ' : ''}
            {card.page != null ? `p.${card.page}` : ''}
          </ThemedText>
          {card.starred ? <ThemedText type="small">★</ThemedText> : null}
        </View>
      ) : null}

      <View style={[styles.mine, { backgroundColor: theme.background, borderColor: theme.backgroundSelected }]}>
        {card.prompt ? (
          <ThemedText type="small" themeColor="textSecondary">
            Q. {card.prompt}
          </ThemedText>
        ) : null}
        <ThemedText numberOfLines={5}>{card.type === 'quote' ? `「${card.body}」` : card.body}</ThemedText>
      </View>

      <View style={[styles.divider, { backgroundColor: theme.textSecondary }]} />
      <View style={styles.footer}>
        <View style={styles.kind}>
          <View style={[styles.dot, { backgroundColor: info.color }]} />
          <ThemedText type="small" style={{ color: info.color }}>
            {info.label}
          </ThemedText>
          {label ? (
            <ThemedText type="small" themeColor="textSecondary">
              {label}
            </ThemedText>
          ) : null}
        </View>
        {themes.length > 0 ? (
          <View style={styles.themes}>
            {themes.map((name) => (
              <ThemedView key={name} type="backgroundSelected" style={styles.chip}>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {name}
                </ThemedText>
              </ThemedView>
            ))}
          </View>
        ) : null}
      </View>
    </>
  );
}

/** カード一覧の1つ分 */
export function CardItem({
  card,
  showBook,
  label,
}: {
  card: CardRow;
  showBook?: boolean;
  label?: string | null;
}) {
  return (
    <Link href={{ pathname: '/card/[id]', params: { id: String(card.id) } }} asChild>
      <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <ThemedView type="backgroundElement" style={styles.card}>
          <CardFace card={card} showBook={showBook} label={label} />
        </ThemedView>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, padding: Spacing.three, gap: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  flex: { flex: 1 },
  mine: { borderRadius: 10, borderWidth: 1, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth, opacity: 0.35 },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  kind: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one + 2, minHeight: 24 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  themes: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: Spacing.one + 2 },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, maxWidth: '100%' },
  badge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeText: { color: '#ffffff', fontSize: 12, lineHeight: 18 },
});
