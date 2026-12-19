/**
 * ISBN から書名・著者を調べる。
 * 外部に送るのは ISBN（本の番号）だけで、ユーザーのメモは送らない。
 */

export type BookInfo = { title: string; author: string };

/** 本の裏のバーコード（EAN-13）のうち、ISBN（978/979 で始まる）だけを受け付ける */
export function toIsbn13(data: string) {
  const digits = data.replace(/[^0-9]/g, '');
  if (digits.length !== 13 || !/^97[89]/.test(digits)) return null;
  const sum = [...digits.slice(0, 12)].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(digits[12]) ? digits : null;
}

async function fetchJson(url: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * openBD の著者表記を読みやすくする。
 * 例: 「Meyberg,Kurt Vachenauer,Peter 高見,穎郎,1928-」→「Kurt Meyberg、Peter Vachenauer、高見穎郎」
 * - 人はスペース区切り、各人は「姓,名[,生没年]」
 * - 「著」「訳」などの役割表記と生没年を取り除く
 */
export function cleanAuthor(author: string) {
  const people = author
    .replace(/[／/]?\s*(著|編|訳|作|文|絵|監修|編著|共著)(?=$|[,、\s])/g, '')
    .split(/[\s、]+/)
    .map((person) => {
      const parts = person.split(',').filter((p) => p && !/^\d{3,4}-?(\d{3,4})?$/.test(p));
      if (parts.length < 2) return parts[0] ?? '';
      const [family, given] = parts;
      return /^[\p{Script=Latin}.'-]+$/u.test(family + given) ? `${given} ${family}` : `${family}${given}`;
    })
    .filter(Boolean);
  return people.join('、');
}

/** openBD（日本の本に強い）→ Google Books → Open Library の順に調べる */
export async function lookupIsbn(isbn: string): Promise<BookInfo | null> {
  const openbd = await fetchJson(`https://api.openbd.jp/v1/get?isbn=${isbn}`);
  const summary = Array.isArray(openbd) ? openbd[0]?.summary : null;
  if (summary?.title) {
    return { title: String(summary.title), author: cleanAuthor(String(summary.author ?? '')) };
  }

  const google = await fetchJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`);
  const info = google?.items?.[0]?.volumeInfo;
  if (info?.title) {
    const title = info.subtitle ? `${info.title} ${info.subtitle}` : String(info.title);
    const author = Array.isArray(info.authors) ? info.authors.join('、') : '';
    return { title, author };
  }

  // Google Books は API キーなしだと上限に達しやすいので、Open Library も試す
  const openLibrary = await fetchJson(
    `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`,
  );
  const ol = openLibrary?.[`ISBN:${isbn}`];
  if (ol?.title) {
    const title = ol.subtitle ? `${ol.title}: ${ol.subtitle}` : String(ol.title);
    const author = Array.isArray(ol.authors) ? ol.authors.map((a: { name: string }) => a.name).join('、') : '';
    return { title, author };
  }
  return null;
}
