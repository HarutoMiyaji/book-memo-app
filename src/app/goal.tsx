import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Chip, Field, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { parseGoal } from '@/domain/goal';
import { getReadingGoal, setReadingGoal } from '@/lib/reading-goal';

const PRESETS = [6, 12, 24, 50];

/** 今年の読書目標（冊数）を決める */
export default function GoalScreen() {
  const year = new Date().getFullYear();
  const current = getReadingGoal(year);
  const [text, setText] = useState(current ? String(current) : '');
  const target = parseGoal(text);

  const save = () => {
    if (target === null) return;
    setReadingGoal(year, target);
    router.back();
  };

  return (
    <StackScreen footer={<Button label="保存" disabled={target === null} onPress={save} />}>
      <Field
        label={`${year}年に読み終えたい冊数`}
        value={text}
        onChangeText={setText}
        keyboardType="number-pad"
        placeholder="例: 12"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <View style={styles.chips}>
        {PRESETS.map((n) => (
          <Chip key={n} label={`${n}冊`} selected={target === n} onPress={() => setText(String(n))} />
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {target
          ? `ひと月におよそ${(target / 12).toFixed(target < 12 ? 1 : 0)}冊のペースです。`
          : '1〜999 の数で入力してください。'}
      </ThemedText>
      {current ? (
        <Button
          variant="secondary"
          label="目標をなくす"
          onPress={() => {
            setReadingGoal(year, null);
            router.back();
          }}
        />
      ) : null}
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
