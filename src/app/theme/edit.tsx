import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Button, Field, StackScreen } from '@/components/ui';
import { trashTheme } from '@/db/trash';
import { getTheme, updateTheme } from '@/db/themes';
import { normalizeThemeName } from '@/domain/themes';
import { useDiscardGuard } from '@/hooks/use-discard-guard';

/** テーマの名前と、自分のまとめを書き換える。削除もここから */
export default function EditThemeScreen() {
  const db = useSQLiteContext();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [initial, setInitial] = useState({ name: '', summary: '' });
  const allowLeave = useDiscardGuard(loaded && (name !== initial.name || summary !== initial.summary));

  useEffect(() => {
    getTheme(db, id).then((theme) => {
      if (theme) {
        setName(theme.name);
        setSummary(theme.summary);
        setInitial({ name: theme.name, summary: theme.summary });
      }
      setLoaded(true);
    });
  }, [db, id]);

  const trimmed = normalizeThemeName(name);

  const save = async () => {
    if (!trimmed) return;
    await updateTheme(db, id, trimmed, summary.trim());
    allowLeave();
    router.back();
  };

  const remove = () =>
    Alert.alert(
      'このテーマを削除しますか？',
      '入れたカードは消えません。30日以内なら、設定の「最近削除した項目」から戻せます。',
      [
        { text: 'キャンセル', style: 'cancel' },
        {
          text: '削除',
          style: 'destructive',
          onPress: async () => {
            await trashTheme(db, id);
            allowLeave();
            router.dismissAll();
          },
        },
      ],
    );

  return (
    <StackScreen>
      <Field label="テーマの名前" value={name} onChangeText={setName} placeholder="例: 習慣化" returnKeyType="done" />
      <Field
        label="自分のまとめ"
        value={summary}
        onChangeText={setSummary}
        placeholder="このテーマについて、いま考えていること"
        multiline
      />
      <Button label="保存" disabled={!trimmed || !loaded} onPress={save} />
      <Button variant="danger" label="このテーマを削除" onPress={remove} />
    </StackScreen>
  );
}
