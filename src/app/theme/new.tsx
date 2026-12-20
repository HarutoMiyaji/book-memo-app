import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { Button, Field, StackScreen } from '@/components/ui';
import { createTheme, findThemeByName } from '@/db/themes';
import { normalizeThemeName } from '@/domain/themes';

/** テーマを作る（名前だけ。作ったらそのテーマの画面へ） */
export default function NewThemeScreen() {
  const db = useSQLiteContext();
  const [name, setName] = useState('');
  const trimmed = normalizeThemeName(name);

  const save = async () => {
    if (!trimmed) return;
    // 同じ名前のテーマがあれば、新しく作らずそれを開く
    const same = await findThemeByName(db, trimmed);
    const id = same ? same.id : await createTheme(db, trimmed);
    router.replace({ pathname: '/theme/[id]', params: { id: String(id) } });
  };

  return (
    <StackScreen footer={<Button label="作る" disabled={!trimmed} onPress={save} />}>
      <Field
        label="テーマの名前"
        value={name}
        onChangeText={setName}
        placeholder="例: 習慣化"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={save}
      />
    </StackScreen>
  );
}
