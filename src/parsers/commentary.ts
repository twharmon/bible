import { COMMENTARY_BY_ID } from '../data/catalog';
import type { CommentaryEntry } from '../types';

interface HelloAoCommentaryResponse {
  commentary?: { id: string; name: string };
  chapter?: {
    number: number;
    introduction?: string;
    content?: Array<{
      type: string;
      number?: number;
      content?: Array<string | { text?: string }>;
    }>;
  };
}

export function parseHelloAoCommentary(
  commentaryId: string,
  bookId: number,
  chapter: number,
  json: HelloAoCommentaryResponse
): CommentaryEntry[] {
  const info = COMMENTARY_BY_ID.get(commentaryId);
  const commentaryName = info?.name ?? json.commentary?.name ?? commentaryId;
  const entries: CommentaryEntry[] = [];

  if (json.chapter?.introduction) {
    entries.push({
      commentaryId,
      commentaryName,
      bookId,
      chapter,
      verse: 0,
      paragraphs: [json.chapter.introduction.trim()],
    });
  }

  for (const item of json.chapter?.content ?? []) {
    if (item.type !== 'verse' || typeof item.number !== 'number') continue;
    const paragraphs = (item.content ?? [])
      .map((c) => (typeof c === 'string' ? c : c.text ?? ''))
      .map((s) => s.trim())
      .filter(Boolean);
    if (paragraphs.length === 0) continue;

    entries.push({
      commentaryId,
      commentaryName,
      bookId,
      chapter,
      verse: item.number,
      paragraphs,
    });
  }

  return entries;
}
