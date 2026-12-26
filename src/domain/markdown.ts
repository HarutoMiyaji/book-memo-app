import { groupByChapter } from './chapters.ts';
import { splitThemes } from './themes.ts';

export type MarkdownBook = {
  title: string;
  author: string;
  isbn: string | null;
  status: string;
  created_at: number;
  finished_at: number | null;
};

export type MarkdownCard = {
  type: string;
  body: string;
  page: number | null;
  prompt: string | null;
  created_at: number;
  /** カードが入っているテーマ名（改行区切り） */
  themes: string | null;
  /** 章（章を使っていなければ省略してよい） */
  chapter_id?: number | null;
};

export type MarkdownChapter = { id: number; title: string };

const STATUS_LABELS: Record<string, string> = {
  reading: '読書中',
  unread: '積読',
  finished: '読了',
  paused: '中断',
};

/** 見出しの順番（読了ふりかえりの問いは別枠にする） */
const TYPE_SECTIONS: { type: string; label: string }[] = [
  { type: 'quote', label: '引用' },
  { type: 'insight', label: '気づき' },
  { type: 'question', label: '疑問' },
  { type: 'action', label: '実践' },
];

function ymd(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** YAML の文字列として安全な形にする（常に二重引用符で囲む） */
function yamlString(s: string) {
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ')}"`;
}

/** 複数行の本文を、引用ブロック（> ）の中に収める */
function quoteBlock(body: string) {
  return body
    .trimEnd()
    .split(/\r?\n/)
    .map((line) => (line ? `> ${line}` : '>'))
    .join('\n');
}

/** Obsidian などのタグとして使える形にする（空白は _ にする） */
function toTag(name: string) {
  return `#${name.replace(/\s+/g, '_')}`;
}

function cardLines(card: MarkdownCard) {
  const lines: string[] = [];
  const meta: string[] = [];
  if (card.page != null) meta.push(`p.${card.page}`);
  const themes = splitThemes(card.themes);
  if (themes.length > 0) meta.push(themes.map(toTag).join(' '));

  if (card.type === 'quote') {
    lines.push(quoteBlock(card.body));
  } else {
    const [first, ...rest] = card.body.trimEnd().split(/\r?\n/);
    lines.push(`- ${first}`);
    for (const r of rest) lines.push(r ? `  ${r}` : '');
  }
  if (meta.length > 0) lines.push(card.type === 'quote' ? `>\n> — ${meta.join(' ')}` : `  （${meta.join(' ')}）`);
  return lines.join('\n');
}

/**
 * 1冊分を Markdown にする。先頭に YAML のプロパティ、そのあとカードの種類ごとの見出し。
 * 読了ふりかえり（問い付きのカード）は「ふりかえり」の見出しにまとめる。
 * 章があれば、章の見出しの下に種類ごとの小見出しを置く。
 */
export function bookToMarkdown(
  book: MarkdownBook,
  cards: MarkdownCard[],
  reflectionPrompts: readonly string[] = [],
  chapters: MarkdownChapter[] = [],
) {
  const out: string[] = [];

  out.push('---');
  out.push(`title: ${yamlString(book.title)}`);
  if (book.author) out.push(`author: ${yamlString(book.author)}`);
  if (book.isbn) out.push(`isbn: ${yamlString(book.isbn)}`);
  out.push(`status: ${STATUS_LABELS[book.status] ?? book.status}`);
  out.push(`registered: ${ymd(book.created_at)}`);
  if (book.finished_at) out.push(`finished: ${ymd(book.finished_at)}`);
  out.push('---');
  out.push('');
  out.push(`# ${book.title.replace(/\s*\r?\n\s*/g, ' ')}`);
  if (book.author) out.push('', book.author);

  // 古い順に並べる（読んだ順に読み返せるように）
  const sorted = [...cards].sort((a, b) => a.created_at - b.created_at);
  const isReflection = (c: MarkdownCard) => c.prompt != null && reflectionPrompts.includes(c.prompt);

  const reflections = sorted.filter(isReflection);
  if (reflections.length > 0) {
    out.push('', '## ふりかえり');
    for (const c of reflections) {
      out.push('', `### ${c.prompt}`, '', c.body.trimEnd());
    }
  }

  const rest = sorted.filter((c) => !isReflection(c));
  const pushTypes = (list: MarkdownCard[], heading: string) => {
    for (const { type, label } of TYPE_SECTIONS) {
      const group = list.filter((c) => c.type === type);
      if (group.length === 0) continue;
      out.push('', `${heading} ${label}`);
      for (const c of group) {
        out.push('');
        if (c.prompt) out.push(`**${c.prompt}**`, '');
        out.push(cardLines(c));
      }
    }
  };

  if (chapters.length === 0) {
    pushTypes(rest, '##');
  } else {
    const groups = groupByChapter(
      chapters,
      rest.map((c) => ({ ...c, chapter_id: c.chapter_id ?? null })),
    );
    for (const { chapter, cards: inChapter } of groups) {
      if (inChapter.length === 0) continue;
      out.push('', `## ${chapter?.title ?? '章なし'}`);
      pushTypes(inChapter, '###');
    }
  }

  return `${out.join('\n')}\n`;
}

/** ファイル名に使えない文字を取り除く */
export function safeFileName(name: string) {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 80)
    .trim();
  return cleaned || '無題の本';
}
