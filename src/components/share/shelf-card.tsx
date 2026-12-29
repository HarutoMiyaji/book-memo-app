import { StyleSheet, View } from 'react-native';

import { APP_NAME, CardText, SampleMark, type CardProps } from '@/components/share/parts';
import type { ShelfData } from '@/domain/share';

const INK = '#3a2a1c';
const SUB = '#8a6f55';
const WOOD = '#9c6b43';
const SPINES = ['#2f5d8a', '#a23e48', '#3f7d5a', '#d08c34', '#5b4b8a', '#1f6f78', '#7a4a32'];
const HEIGHTS = [176, 162, 184, 154, 170, 180, 166];
const PER_SHELF = 7;
const CHARS = 10;

/** 案A: 今年読み終えた本が背表紙になって並ぶ本棚 */
export function ShelfCard({ data, u }: CardProps<ShelfData>) {
  const shelves = [data.titles.slice(0, PER_SHELF), data.titles.slice(PER_SHELF, PER_SHELF * 2)];
  const hidden = data.count - data.titles.length;
  return (
    <View style={[styles.card, { padding: 24 * u }]}>
      {data.sample ? <SampleMark u={u} color={SUB} /> : null}
      <View style={styles.center}>
        <CardText u={u} size={17} color={SUB} bold>
          {data.year}年の本棚
        </CardText>
        <CardText u={u} size={72} color={INK} bold>
          {data.count}
          <CardText u={u} size={24} color={INK} bold>
            冊
          </CardText>
        </CardText>
        <CardText u={u} size={13} color={SUB}>
          書き留めたカード {data.cards}枚
        </CardText>
      </View>

      <View style={{ gap: 18 * u }}>
        {shelves.map((titles, row) => (
          <View key={row}>
            <View style={[styles.books, { height: 188 * u, gap: 3 * u, paddingHorizontal: 6 * u }]}>
              {titles.map((title, i) => {
                const chars = Array.from(title);
                const shown = chars.length > CHARS ? [...chars.slice(0, CHARS - 1), '︙'] : chars;
                return (
                  <View
                    key={i}
                    style={[
                      styles.spine,
                      {
                        width: 40 * u,
                        height: HEIGHTS[(i + row * 3) % HEIGHTS.length] * u,
                        borderRadius: 4 * u,
                        paddingTop: 10 * u,
                        backgroundColor: SPINES[(i + row * 2) % SPINES.length],
                      },
                    ]}>
                    {shown.map((ch, j) => (
                      <CardText key={j} u={u} size={12} color="#ffffff" bold style={{ lineHeight: 15 * u }}>
                        {ch === 'ー' ? '｜' : ch}
                      </CardText>
                    ))}
                  </View>
                );
              })}
            </View>
            <View style={{ height: 10 * u, backgroundColor: WOOD, borderRadius: 3 * u }} />
          </View>
        ))}
      </View>

      <View style={styles.center}>
        {hidden > 0 ? (
          <CardText u={u} size={12} color={SUB}>
            ほか{hidden}冊
          </CardText>
        ) : null}
        <CardText u={u} size={15} color={INK} bold>
          {APP_NAME}
        </CardText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: '#f3e9d7', justifyContent: 'space-between' },
  center: { alignItems: 'center' },
  books: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  spine: { alignItems: 'center', overflow: 'hidden' },
});
