import { StyleSheet, View } from 'react-native';

import { APP_NAME, CardText, SampleMark, type CardProps } from '@/components/share/parts';
import type { ReceiptData } from '@/domain/share';

const INK = '#222222';
const SUB = '#777777';
const BARS = [3, 1, 2, 1, 4, 1, 1, 3, 2, 1, 2, 4, 1, 3, 1, 1, 2, 3, 1, 4, 2, 1, 3, 1, 2, 1, 4, 1, 2, 3];

function Row({ u, label, value, size = 14, bold }: { u: number; label: string; value: string; size?: number; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <CardText u={u} size={size} color={INK} bold={bold} numberOfLines={1} style={styles.label}>
        {label}
      </CardText>
      <CardText u={u} size={size} color={INK} bold={bold}>
        {value}
      </CardText>
    </View>
  );
}

/** 案B: 今月の読書を買い物のレシートのように書き出す */
export function ReceiptCard({ data, u }: CardProps<ReceiptData>) {
  const lines: [string, number, string][] = [
    ['引用', data.cards.quote, '枚'],
    ['気づき', data.cards.insight, '枚'],
    ['疑問', data.cards.question, '枚'],
    ['実践', data.cards.action, '枚'],
    ['復習', data.reviews, '回'],
  ];
  const cards = data.cards.quote + data.cards.insight + data.cards.question + data.cards.action;
  const rest = data.finishedCount - data.titles.length;

  const rule = (
    <CardText u={u} size={12} color={SUB} numberOfLines={1} ellipsizeMode="clip">
      {'- '.repeat(60)}
    </CardText>
  );

  return (
    <View style={[styles.card, { padding: 24 * u }]}>
      {data.sample ? <SampleMark u={u} color="#ffffff" /> : null}
      <View style={[styles.paper, { padding: 22 * u, gap: 4 * u }]}>
        <CardText u={u} size={22} color={INK} bold style={styles.center}>
          読書レシート
        </CardText>
        <CardText u={u} size={13} color={SUB} style={styles.center}>
          {data.year}年{data.month}月分
        </CardText>
        {rule}
        <Row u={u} label="読み終えた本" value={`${data.finishedCount}冊`} bold />
        {data.titles.map((title, i) => (
          <CardText key={i} u={u} size={13} color={INK} numberOfLines={1} style={{ paddingLeft: 10 * u }}>
            ・{title}
          </CardText>
        ))}
        {rest > 0 ? (
          <CardText u={u} size={12} color={SUB} style={{ paddingLeft: 10 * u }}>
            ほか{rest}冊
          </CardText>
        ) : null}
        {rule}
        {lines.map(([label, n, unit]) => (
          <Row u={u} key={label} label={label} value={`${n}${unit}`} />
        ))}
        {rule}
        <Row u={u} label="本と向き合った日" value={`${data.activeDays}日`} size={16} bold />
        <Row u={u} label="合計カード" value={`${cards}枚`} size={16} bold />
        <View style={[styles.barcode, { height: 34 * u, marginTop: 12 * u, gap: 2 * u }]}>
          {BARS.map((w, i) => (
            <View key={i} style={{ width: w * 1.6 * u, backgroundColor: INK }} />
          ))}
        </View>
        <CardText u={u} size={14} color={INK} bold style={styles.center}>
          {APP_NAME}
        </CardText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: '#e4572e', justifyContent: 'center' },
  paper: { backgroundColor: '#fffdf8' },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  label: { flexShrink: 1 },
  barcode: { flexDirection: 'row', justifyContent: 'center' },
});
