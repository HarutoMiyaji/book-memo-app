import Constants from 'expo-constants';
import { StyleSheet, Text, type TextProps, View } from 'react-native';

/** 共有カードは幅 360 を基準に作り、u（表示幅 / 360）を掛けて画面に合わせる */
export type CardProps<T> = { data: T; u: number };

export const APP_NAME = Constants.expoConfig?.name ?? '読書思考ノート';

/** カード内の文字。端末の文字サイズ設定で画像の配置が崩れないようにする */
export function CardText({
  size,
  color,
  u,
  bold,
  style,
  ...props
}: TextProps & { size: number; color: string; u: number; bold?: boolean }) {
  return (
    <Text
      allowFontScaling={false}
      style={[{ fontSize: size * u, lineHeight: size * u * 1.35, color, fontWeight: bold ? '700' : '400' }, style]}
      {...props}
    />
  );
}

/** 記録がないときに出す見本の印。画像にも残して、実際の記録と間違えないようにする */
export function SampleMark({ u, color }: { u: number; color: string }) {
  return (
    <View style={[styles.mark, { top: 12 * u, right: 12 * u, borderColor: color, paddingHorizontal: 8 * u }]}>
      <CardText u={u} size={11} color={color} bold>
        見本
      </CardText>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { position: 'absolute', borderWidth: 1, borderRadius: 999 },
});
