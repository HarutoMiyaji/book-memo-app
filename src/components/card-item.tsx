import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { cardTypeInfo, type CardRow } from '@/db/types';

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

/** カード一覧の1行 */
export function CardItem({
  card,
  showBook,
  label,
}: {
  card: CardRow;
  showBook?: boolean;
  label?: string | null;
}) {
  const info = cardTypeInfo(card.type);
  return (
    <Link href={{ pathname: '/card/[id]', params: { id: String(card.id) } }} asChild>
      <Pressable style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <ThemedView type="backgroundElement" style={[styles.card, { borderLeftColor: info.color }]}>
          <View style={styles.meta}>
            <CardTypeBadge type={card.type} />
            {label ? (
              <ThemedText type="small" themeColor="textSecondary">
                {label}
              </ThemedText>
            ) : null}
            {card.page != null ? (
              <ThemedText type="small" themeColor="textSecondary">
                p.{card.page}
              </ThemedText>
            ) : null}
            <View style={styles.spacer} />
            {card.starred ? <ThemedText type="small">★</ThemedText> : null}
          </View>
          {card.prompt ? (
            <ThemedText type="small" themeColor="textSecondary">
              Q. {card.prompt}
            </ThemedText>
          ) : null}
          <ThemedText numberOfLines={4} style={card.type === 'quote' ? styles.quote : undefined}>
            {card.type === 'quote' ? `「${card.body}」` : card.body}
          </ThemedText>
          {card.tags ? (
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {card.tags
                .split(' ')
                .map((t) => `#${t}`)
                .join(' ')}
            </ThemedText>
          ) : null}
          {showBook ? (
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              『{card.book_title}』
            </ThemedText>
          ) : null}
        </ThemedView>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderLeftWidth: 4,
    padding: Spacing.three - 4,
    gap: Spacing.one,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  spacer: { flex: 1 },
  badge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeText: { color: '#ffffff', fontSize: 12, lineHeight: 18 },
  quote: { fontStyle: 'italic' },
});
