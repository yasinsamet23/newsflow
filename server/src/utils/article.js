import crypto from 'node:crypto';

export const articleId = (url) => crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);

/** Only allows http(s) links (blocks javascript: and other XSS vectors). */
export function safeUrl(value) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function stripHtml(value) {
  if (typeof value !== 'string') return null;
  const text = value
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

/** Converts raw provider data into the common article shape. */
export function buildArticle({ title, description, url, imageUrl, source, author, publishedAt, category }) {
  const link = safeUrl(url);
  if (!link || !title) return null;
  return {
    id: articleId(link),
    title: title.trim(),
    description: stripHtml(description),
    url: link,
    imageUrl: safeUrl(imageUrl),
    source: source || null,
    author: stripHtml(author),
    publishedAt: publishedAt || null,
    category: category || null,
  };
}
