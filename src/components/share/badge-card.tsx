import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { APP_NAME, CardText, SampleMark, type CardProps } from '@/components/share/parts';
import type { BadgeData } from '@/domain/share';

const SUB = '#9aa3b8';

/** 案C: 一番新しい実績のメダルと、続けた日の足あと */
export function BadgeCard({ data, u }: CardProps<BadgeData>) {
  const medal = 168 * u;
  return (
    <View style={[styles.card, { padding: 28 * u }]}>
      {data.sample ? <SampleMark u={u} color={SUB} /> : null}
      <CardText u={u} size={15} color={SUB} bold>
        実績を達成しました
      </CardText>

      <View style={[styles.center, { gap: 10 * u }]}>
        <View
          style={[
            styles.medal,
            {
              width: medal,
              height: medal,
              borderRadius: medal / 2,
              borderWidth: 8 * u,
              backgroundColor: data.color,
            },
          ]}>
          <SymbolView
            name={data.icon}
            tintColor="#ffffff"
            size={76 * u}
            fallback={
              <CardText u={u} size={64} color="#ffffff">
                ★
              </CardText>
            }
          />
        </View>
        <CardText u={u} size={28} color="#ffffff" bold style={styles.text}>
          {data.title}
        </CardText>
        <CardText u={u} size={15} color={SUB}>
          {data.detail}
        </CardText>
      </View>

      <View style={styles.stats}>
        <Stat u={u} value={`${data.streak}日`} label="連続で復習" />
        <Stat u={u} value={`${data.unlocked}/${data.total}`} label="集めた実績" />
      </View>

      <View style={styles.center}>
        <View style={[styles.grid, { width: 7 * 24 * u + 6 * 6 * u, gap: 6 * u }]}>
          {data.days.map((on, i) => (
            <View
              key={i}
              style={{ width: 24 * u, height: 24 * u, borderRadius: 6 * u, backgroundColor: on ? data.color : '#262d45' }}
            />
          ))}
        </View>
        <CardText u={u} size={11} color={SUB} style={{ marginTop: 6 * u }}>
          直近35日の読書の足あと
        </CardText>
      </View>

      <CardText u={u} size={15} color="#ffffff" bold>
        {APP_NAME}
      </CardText>
    </View>
  );
}

function Stat({ u, value, label }: { u: number; value: string; label: string }) {
  return (
    <View style={styles.center}>
      <CardText u={u} size={26} color="#ffffff" bold>
        {value}
      </CardText>
      <CardText u={u} size={11} color={SUB}>
        {label}
      </CardText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: '#121829', alignItems: 'center', justifyContent: 'space-between' },
  center: { alignItems: 'center' },
  text: { textAlign: 'center' },
  medal: { alignItems: 'center', justifyContent: 'center', borderColor: '#ffffff33' },
  stats: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-evenly' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
});
