import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChapterSelect } from '@/components/chapter-select';
import { ThemePicker } from '@/components/theme-picker';
import { ThemedText } from '@/components/themed-text';
import { Chip, Field } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { CARD_TYPES, type CardType, type Chapter } from '@/db/types';

const PLACEHOLDERS: Record<CardType, string> = {
  quote: '本の文章をそのまま書き写す',
  insight: '読んで考えたこと・気づいたこと',
  question: '疑問に思ったこと・もっと知りたいこと',
  action: 'やってみたいこと',
};

export type CardForm = {
  type: CardType;
  body: string;
  /** 入力欄の文字のまま持つ（保存するときに pageNumber で数にする） */
  page: string;
  chapterId: number | null;
  star: boolean;
  themes: string[];
  /** テーマ名の打ちかけ */
  themeDraft: string;
};

export const EMPTY_CARD_FORM: CardForm = {
  type: 'insight',
  body: '',
  page: '',
  chapterId: null,
  star: false,
  themes: [],
  themeDraft: '',
};

export function pageNumber(page: string) {
  const n = Number.parseInt(page, 10);
  return Number.isFinite(n) ? n : null;
}

/** 記録と編集で共通の入力欄（種類・本文・章・ページ・復習・テーマ） */
export function CardFields({
  form,
  onChange,
  bookId,
  chapters,
  knownThemes,
  prompt,
  autoFocus,
  children,
}: {
  form: CardForm;
  onChange: (changes: Partial<CardForm>) => void;
  bookId: string;
  chapters: Chapter[];
  knownThemes: string[];
  /** 問いへの答えなら、その問い */
  prompt?: string | null;
  autoFocus?: boolean;
  /** ページの行とテーマのあいだに足すもの */
  children?: ReactNode;
}) {
  return (
    <>
      <View style={styles.chips}>
        {CARD_TYPES.map((t) => (
          <Chip
            key={t.value}
            label={t.label}
            color={t.color}
            selected={form.type === t.value}
            onPress={() => onChange({ type: t.value })}
          />
        ))}
      </View>
      {prompt ? <ThemedText type="smallBold">Q. {prompt}</ThemedText> : null}
      <Field
        value={form.body}
        onChangeText={(body) => onChange({ body })}
        placeholder={PLACEHOLDERS[form.type]}
        multiline
        autoFocus={autoFocus}
      />
      {chapters.length > 0 ? (
        <ChapterSelect chapters={chapters} value={form.chapterId} onChange={(chapterId) => onChange({ chapterId })} />
      ) : (
        <Pressable
          onPress={() => router.push({ pathname: '/book/chapters', params: { bookId } })}
          accessibilityRole="button">
          <ThemedText type="linkPrimary">＋ 章（目次）を登録</ThemedText>
        </Pressable>
      )}
      <View style={styles.row}>
        <View style={styles.page}>
          <Field label="ページ" value={form.page} onChangeText={(page) => onChange({ page })} keyboardType="number-pad" placeholder="—" />
        </View>
        <View style={styles.starBox}>
          <Chip
            label={form.star ? '★ 復習する' : '☆ 復習する'}
            selected={form.star}
            color="#e0a800"
            onPress={() => onChange({ star: !form.star })}
          />
        </View>
      </View>
      {children}
      <ThemedText type="smallBold" themeColor="textSecondary">
        テーマ
      </ThemedText>
      <ThemePicker
        selected={form.themes}
        known={knownThemes}
        onChange={(themes) => onChange({ themes })}
        draft={form.themeDraft}
        onDraftChange={(themeDraft) => onChange({ themeDraft })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.three },
  page: { width: 110 },
  starBox: { paddingBottom: Spacing.one },
});
