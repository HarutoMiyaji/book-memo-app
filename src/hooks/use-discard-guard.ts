import { useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useCallback, useRef } from 'react';
import { Alert } from 'react-native';

/**
 * 入力の途中で閉じようとしたら（キャンセル・下へのスワイプ・戻る）、捨ててよいか確かめる。
 * 保存したあとに閉じるときは、返り値の関数を呼んでから閉じる（確認を出さない）。
 */
export function useDiscardGuard(dirty: boolean) {
  const navigation = useNavigation();
  const leaving = useRef(false);

  usePreventRemove(dirty, ({ data }) => {
    if (leaving.current) {
      navigation.dispatch(data.action);
      return;
    }
    Alert.alert('入力した内容を捨てますか？', undefined, [
      { text: '入力を続ける', style: 'cancel' },
      { text: '捨てる', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  return useCallback(() => {
    leaving.current = true;
  }, []);
}
