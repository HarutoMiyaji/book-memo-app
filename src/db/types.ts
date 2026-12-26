export type BookStatus = 'unread' | 'reading' | 'finished' | 'paused';

export const BOOK_STATUSES: { value: BookStatus; label: string }[] = [
  { value: 'reading', label: '読書中' },
  { value: 'unread', label: '積読' },
  { value: 'finished', label: '読了' },
  { value: 'paused', label: '中断' },
];

export function bookStatusLabel(status: BookStatus) {
  return BOOK_STATUSES.find((s) => s.value === status)?.label ?? status;
}

export type Book = {
  id: number;
  title: string;
  author: string;
  status: BookStatus;
  created_at: number;
  updated_at: number;
  finished_at: number | null;
  isbn: string | null;
  /** 端末内に保存した表紙画像のファイル名（なければ色の表紙） */
  cover: string | null;
};

export type BookWithCount = Book & {
  card_count: number;
  /** その本のカードが入っているテーマ（改行区切り） */
  themes: string | null;
};

export type CardType = 'quote' | 'insight' | 'question' | 'action';

export const CARD_TYPES: { value: CardType; label: string; color: string }[] = [
  { value: 'quote', label: '引用', color: '#3c87f7' },
  { value: 'insight', label: '気づき', color: '#2fa36b' },
  { value: 'question', label: '疑問', color: '#e08a1e' },
  { value: 'action', label: '実践', color: '#c2417a' },
];

export function cardTypeInfo(type: CardType) {
  return CARD_TYPES.find((t) => t.value === type) ?? CARD_TYPES[1];
}

export type Card = {
  id: number;
  book_id: number;
  type: CardType;
  body: string;
  page: number | null;
  /** 問いかけへの回答として作られたカードなら、その問い */
  prompt: string | null;
  created_at: number;
  updated_at: number;
  /** 実践カードを試したか尋ねる日時（UNIX ミリ秒）。決めていなければ null */
  practice_at: number | null;
  /** 章（決めていなければ null） */
  chapter_id: number | null;
};

export type Chapter = {
  id: number;
  book_id: number;
  title: string;
  position: number;
};

/** 一覧表示用: 本のタイトルと復習対象かどうかを含む */
export type CardRow = Card & {
  book_title: string;
  starred: number;
  /** そのカードが入っているテーマ名（改行区切り。なければ null） */
  themes: string | null;
  /** 章の名前（章がなければ null） */
  chapter_title: string | null;
};

export type LinkedCard = CardRow & { label: string | null; direction: 'from' | 'to' };
