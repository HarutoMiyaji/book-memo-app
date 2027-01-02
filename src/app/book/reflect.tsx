import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Field, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { createCard } from '@/db/queries';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { REFLECTION_PROMPTS } from '@/lib/prompts';

/** 読了ふりかえり: 5つの問いに順に答える。答えは「気づき」カードとして保存する */
export default function ReflectScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const db = useSQLiteContext();
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState('');
  const [saved, setSaved] = useState(0);

  const prompt = REFLECTION_PROMPTS[step];
  const isLast = step === REFLECTION_PROMPTS.length - 1;

  const allowLeave = useDiscardGuard(answer.trim() !== '');
  const once = useSingleFlight();

  const next = async (save: boolean) => {
    if (save && answer.trim()) {
      await createCard(db, {
        bookId: Number(bookId),
        type: 'insight',
        body: answer.trim(),
        page: null,
        prompt,
      });
      setSaved((n) => n + 1);
    }
    setAnswer('');
    if (isLast) {
      allowLeave();
      router.back();
    } else {
      setStep((s) => s + 1);
    }
  };

  return (
    <StackScreen>
      <View style={styles.progress}>
        {REFLECTION_PROMPTS.map((p, i) => (
          <View key={p} style={[styles.dot, i <= step && styles.dotActive]} />
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {step + 1} / {REFLECTION_PROMPTS.length}
        {saved > 0 ? ` ・ ${saved} 件保存済み` : ''}
      </ThemedText>
      <ThemedText type="subtitle" style={styles.prompt}>
        {prompt}
      </ThemedText>
      <Field
        key={step}
        value={answer}
        onChangeText={setAnswer}
        placeholder="思いつくままに書いてOK"
        multiline
        autoFocus
      />
      <Button label={isLast ? '保存して終わる' : '保存して次へ'} onPress={() => once(() => next(true))} disabled={!answer.trim()} />
      <Button variant="secondary" label={isLast ? 'スキップして終わる' : 'スキップ'} onPress={() => once(() => next(false))} />
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: Spacing.one },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#8884' },
  dotActive: { backgroundColor: '#208AEF' },
  prompt: { fontSize: 24, lineHeight: 34 },
});
