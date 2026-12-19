/** タイトルから決まる表紙の色（書影の代わり） */
export function coverColor(title: string) {
  const palette = ['#3c87f7', '#2fa36b', '#e08a1e', '#c2417a', '#7a5af5', '#1a9ba8', '#8a6d3b'];
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return palette[hash % palette.length];
}
