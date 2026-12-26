import type { CardType } from '@/db/types';

export type Prompt = {
  text: string;
  /** 回答カードとのリンクにつけるラベル */
  label: string;
  /** 回答カードの種類 */
  answerType: CardType;
};

/** カードの種類ごとの問いかけ（ルールベース。AI は使わない） */
export const PROMPTS: Record<CardType, Prompt[]> = {
  quote: [
    { text: 'なぜ著者はそう言える？', label: '根拠', answerType: 'insight' },
    { text: '自分の言葉で言い換えると？', label: '言い換え', answerType: 'insight' },
    { text: '具体例は？', label: '具体例', answerType: 'insight' },
  ],
  insight: [
    { text: 'なぜそう思った？', label: '根拠', answerType: 'insight' },
    { text: '反対の立場からはどう見える？', label: '反論', answerType: 'insight' },
    { text: '他の本で似た話は？', label: '関連', answerType: 'insight' },
  ],
  question: [
    { text: '仮の答えは？', label: '仮説', answerType: 'insight' },
    { text: '本の中に答えのヒントはあった？', label: '根拠', answerType: 'quote' },
  ],
  action: [
    { text: 'いつ・どこで試す？', label: '計画', answerType: 'action' },
    { text: '試した結果は？', label: '結果', answerType: 'insight' },
  ],
};

/** 読了ふりかえりの問い */
export const REFLECTION_PROMPTS = [
  'この本を一言で表すと？',
  '一番の学びは？',
  '納得できなかった点・疑問は？',
  '明日から何を変える？',
  '誰に（どんな人に）薦めたい？',
] as const;

export const REFLECTION_LABEL = 'まとめ';

/** 章を読み終えたときの問い */
export const CHAPTER_PROMPT = 'この章を一言で言うと？';
