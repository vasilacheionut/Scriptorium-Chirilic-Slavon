export interface TextSegment {
  id: number;
  text: string;
  /** Number of line breaks that preceded this segment (0 = same line, 1 = line break, 2+ = paragraph break) */
  breaksBefore: number;
}

const ABBREVIATIONS = new Set([
  'sf',
  'nr',
  'cap',
  'dr',
  'ex',
  'etc',
  'p',
  'pag',
  'vol',
  'v',
  'vv',
  'fig',
  'ms',
  'sl',
  'str',
  'prof',
  'dl',
  'dna',
  'd-l',
  'd-na',
  'd.hr',
  'î.hr',
  'd.h',
  'i.e',
  'a.d',
  'a.m'
]);

function endsWithAbbreviation(raw: string): boolean {
  const cleaned = raw.trim().replace(/[.,;:!?»”"'()[\]]+$/g, '');
  if (!cleaned) return false;
  const lastToken = cleaned.split(/\s+/).pop() || '';
  const lower = lastToken.toLowerCase();
  if (ABBREVIATIONS.has(lower)) return true;
  // Single-letter initials like "I." or "M."
  if (/^[a-zăâîșț]$/i.test(lower)) return true;
  // Dotted short forms like "d.Hr." or "î.Hr."
  if (/^[a-zăâîșț]{1,2}\.[a-zăâîșț]{1,3}$/i.test(lower)) return true;
  return false;
}

/**
 * Splits Romanian, Old Cyrillic, or Church Slavonic text into natural readable
 * sentences/lines while keeping paragraph breaks intact and avoiding splits on
 * common abbreviations (Sf., d.Hr., nr., etc.).
 */
export function splitIntoSentences(input: string): TextSegment[] {
  if (!input || !input.trim()) return [];

  const normalized = input.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const segments: TextSegment[] = [];
  let pendingBreaks = 0;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx].trim();
    if (!line) {
      pendingBreaks = Math.min(2, pendingBreaks + 1);
      continue;
    }

    const breaksForFirst = segments.length === 0 ? 0 : Math.max(1, pendingBreaks);
    pendingBreaks = 0;

    // Split on sentence-ending punctuation followed by whitespace (keeping closing quotes/brackets)
    const parts: string[] = [];
    let start = 0;
    const endPunctRe = /([.!?…]+[\u00BB\u201D\u2019"')\]}]*)(?=\s+)/g;
    let match: RegExpExecArray | null;

    while ((match = endPunctRe.exec(line)) !== null) {
      const candidateEnd = match.index + match[0].length;
      const candidate = line.slice(start, candidateEnd).trim();
      const beforePunct = line.slice(start, match.index);
      const isEllipsisMid = match[0].includes('…') || match[0].includes('...');
      const nextChar = line.slice(candidateEnd).trimStart()[0] || '';
      const nextStartsLower =
        nextChar.length > 0 &&
        nextChar === nextChar.toLowerCase() &&
        nextChar !== nextChar.toUpperCase();

      if (endsWithAbbreviation(beforePunct) && !match[0].includes('!') && !match[0].includes('?')) {
        continue;
      }
      if (isEllipsisMid && nextStartsLower) {
        continue;
      }
      if (candidate.length > 0) {
        parts.push(candidate);
        start = candidateEnd;
      }
    }

    const tail = line.slice(start).trim();
    if (tail.length > 0) {
      parts.push(tail);
    }

    // Merge tiny trailing/orphan fragments (e.g. "—" or single punctuation) into previous sentence
    const merged: string[] = [];
    for (const part of parts) {
      if (merged.length > 0 && part.length <= 2 && !/[a-zA-ZăâîșțĂÂÎȘȚ\u0400-\u052F0-9]/.test(part)) {
        merged[merged.length - 1] += ` ${part}`;
      } else {
        merged.push(part);
      }
    }

    merged.forEach((sentence, sIdx) => {
      segments.push({
        id: segments.length,
        text: sentence,
        breaksBefore: sIdx === 0 ? breaksForFirst : 0
      });
    });

    pendingBreaks = 1;
  }

  return segments;
}
