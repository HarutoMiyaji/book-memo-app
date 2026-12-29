import * as Sharing from 'expo-sharing';
import { type ComponentRef, type PropsWithChildren, type RefObject } from 'react';
import { PixelRatio, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** 共有する画像の大きさ（px）。story は縦型動画の SNS に合わせた 9:16。 */
const SIZES = {
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
} as const;

export type ShareFormat = keyof typeof SIZES;

/** useRef<ShareCardRef>(null) で作って ShareCard と shareCard に渡す。 */
export type ShareCardRef = ComponentRef<typeof View>;

type ShareCardProps = PropsWithChildren<{
  ref: RefObject<ShareCardRef | null>;
  format?: ShareFormat;
  style?: ViewStyle;
}>;

/**
 * 画像にして共有する枠。中身（記録や成果）はアプリごとに作る。
 * アプリ名を入れて、画像を見た人がアプリを探せるようにする。
 */
export function ShareCard({ ref, format = 'story', style, children }: ShareCardProps) {
  const { width, height } = SIZES[format];
  return (
    // collapsable={false} がないと、Android で撮影できないことがある。
    <View ref={ref} collapsable={false} style={[styles.card, { aspectRatio: width / height }, style]}>
      {children}
    </View>
  );
}

/**
 * ShareCard を画像にして、OS の共有シートを開く。
 * 共有できない環境（ブラウザ版など）では false を返すので、画面でそのことを伝える。
 */
export async function shareCard(ref: RefObject<ShareCardRef | null>, format: ShareFormat = 'story') {
  if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) return false;
  const { width, height } = SIZES[format];
  const scale = PixelRatio.get();
  const uri = await captureRef(ref, {
    format: 'png',
    result: 'tmpfile',
    width: width / scale,
    height: height / scale,
  });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
  return true;
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    overflow: 'hidden',
  },
});
