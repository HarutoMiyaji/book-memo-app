import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Panel } from '@/components/ui';
import { lookupIsbn, toIsbn13, type BookInfo } from '@/lib/isbn';

/** 本の裏のバーコード（ISBN）を読み取り、書名と著者を調べて返す */
export function IsbnScanner({ onFound, onClose }: { onFound: (info: BookInfo) => void; onClose: () => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [message, setMessage] = useState('本の裏の、978 から始まるバーコードを枠に入れてください');
  const [looking, setLooking] = useState(false);
  const handled = useRef<string | null>(null);

  const onScanned = async ({ data }: BarcodeScanningResult) => {
    const isbn = toIsbn13(data);
    // 同じバーコードを何度も読まない。上段の価格バーコード（192…）は無視する
    if (!isbn || handled.current === isbn || looking) return;
    handled.current = isbn;
    setLooking(true);
    setMessage(`ISBN ${isbn} を調べています…`);
    const info = await lookupIsbn(isbn);
    setLooking(false);
    if (info) {
      onFound(info);
    } else {
      setMessage(`ISBN ${isbn} の本が見つかりませんでした。タイトルを手で入力してください。`);
    }
  };

  if (!permission) return null;

  if (!permission.granted) {
    return (
      <Panel>
        <ThemedText type="small">バーコードを読み取るには、カメラの使用を許可してください。</ThemedText>
        {permission.canAskAgain ? (
          <Button small label="カメラを許可する" onPress={requestPermission} />
        ) : (
          <Button small label="設定を開く" onPress={() => Linking.openSettings()} />
        )}
        <Button small variant="secondary" label="閉じる" onPress={onClose} />
      </Panel>
    );
  }

  return (
    <Panel>
      <View style={styles.cameraBox}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
          onBarcodeScanned={looking ? undefined : onScanned}
        />
        <View style={styles.frame} pointerEvents="none" />
        {looking ? <ActivityIndicator style={styles.spinner} color="#ffffff" size="large" /> : null}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {message}
      </ThemedText>
      <Button small variant="secondary" label="閉じる" onPress={onClose} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  cameraBox: { height: 200, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000000' },
  frame: {
    position: 'absolute',
    left: '12%',
    right: '12%',
    top: '30%',
    bottom: '30%',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
    borderRadius: 8,
  },
  spinner: { position: 'absolute', alignSelf: 'center', top: '40%' },
});
