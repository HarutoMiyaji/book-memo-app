import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { BadgeCard } from '@/components/share/badge-card';
import { ReceiptCard } from '@/components/share/receipt-card';
import { ShelfCard } from '@/components/share/shelf-card';
import { ThemedText } from '@/components/themed-text';
import { Button, Chip, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getAchievementSource } from '@/db/achievements';
import { getShareSource } from '@/db/share';
import { buildAchievements } from '@/domain/achievements';
import { badgeData, receiptData, shelfData } from '@/domain/share';
import { useDbQuery } from '@/hooks/use-db-query';
import { ShareCard, shareCard, type ShareCardRef } from '@/lib/share';

const VARIANTS = [
  { key: 'a', label: '案A 本棚' },
  { key: 'b', label: '案B レシート' },
  { key: 'c', label: '案C 実績' },
] as const;

type Variant = (typeof VARIANTS)[number]['key'];

/** 記録を画像にして共有する画面。3 案を切り替えて試せる（選んだら残りは消す） */
export default function ShareScreen() {
  const params = useLocalSearchParams<{ v?: Variant }>();
  const [variant, setVariant] = useState<Variant>(
    () => VARIANTS.find((v) => v.key === params.v)?.key ?? 'a',
  );
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<ShareCardRef>(null);
  const window = useWindowDimensions();
  // 9:16 のカードが、切り替えと下のボタンを除いた高さに収まる幅
  const width = Math.max(220, Math.min(360, window.width - Spacing.three * 2, ((window.height - 260) * 9) / 16));
  const u = width / 360;

  const { data } = useDbQuery(async (db) => {
    const source = await getShareSource(db);
    return {
      shelf: shelfData(source),
      receipt: receiptData(source),
      badge: badgeData(source, buildAchievements(await getAchievementSource(db))),
    };
  });

  const share = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (!(await shareCard(ref))) setMessage('この端末では共有できません');
    } catch {
      setMessage('画像を作れませんでした');
    } finally {
      setBusy(false);
    }
  };

  const sample = data
    ? { a: data.shelf.sample, b: data.receipt.sample, c: data.badge.sample }[variant]
    : false;

  return (
    <StackScreen footer={<Button label="画像をシェア" onPress={share} disabled={!data || busy} />}>
      <View style={styles.chips}>
        {VARIANTS.map((v) => (
          <Chip
            key={v.key}
            label={v.label}
            selected={variant === v.key}
            onPress={() => {
              setVariant(v.key);
              setMessage(null);
            }}
          />
        ))}
      </View>
      {message || sample ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
          {message ?? '記録がまだないので、見本を表示しています'}
        </ThemedText>
      ) : null}
      {data ? (
        <View style={[styles.preview, { width, borderRadius: 16 }]}>
          <ShareCard ref={ref}>
            {variant === 'a' ? <ShelfCard data={data.shelf} u={u} /> : null}
            {variant === 'b' ? <ReceiptCard data={data.receipt} u={u} /> : null}
            {variant === 'c' ? <BadgeCard data={data.badge} u={u} /> : null}
          </ShareCard>
        </View>
      ) : null}
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
  note: { textAlign: 'center' },
  preview: { alignSelf: 'center', overflow: 'hidden' },
});
