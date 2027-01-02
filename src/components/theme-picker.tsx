import { StyleSheet, View } from 'react-native';

import { Button, Chip, Field } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { normalizeThemeName } from '@/domain/themes';

/**
 * カードを入れるテーマを選ぶ。今あるテーマはチップで選び、新しいテーマは名前を入れて追加する。
 * 選んだテーマの名前の一覧を、そのまま onChange で返す。
 */
export function ThemePicker({
  selected,
  known,
  onChange,
  draft,
  onDraftChange,
  autoFocus,
}: {
  selected: string[];
  /** 選べるテーマ（よく使うものから） */
  known: string[];
  onChange: (names: string[]) => void;
  /** 入力欄の打ちかけ。保存するときに withThemeDraft で含める */
  draft: string;
  onDraftChange: (draft: string) => void;
  autoFocus?: boolean;
}) {
  const shown = [...new Set([...selected, ...known])];

  const toggle = (name: string) =>
    onChange(selected.includes(name) ? selected.filter((n) => n !== name) : [...selected, name]);

  const addDraft = () => {
    const name = normalizeThemeName(draft);
    if (!name) return;
    if (!selected.includes(name)) onChange([...selected, name]);
    onDraftChange('');
  };

  return (
    <View style={styles.box}>
      {shown.length > 0 ? (
        <View style={styles.chips}>
          {shown.map((name) => (
            <Chip key={name} label={name} selected={selected.includes(name)} onPress={() => toggle(name)} />
          ))}
        </View>
      ) : null}
      <View style={styles.addRow}>
        <View style={styles.flex}>
          <Field
            value={draft}
            onChangeText={onDraftChange}
            placeholder="新しいテーマの名前"
            returnKeyType="done"
            onSubmitEditing={addDraft}
            autoFocus={autoFocus}
          />
        </View>
        <Button small variant="secondary" label="追加" onPress={addDraft} disabled={!draft.trim()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
