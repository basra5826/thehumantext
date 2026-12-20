// Client-side checks that show users what the rewrite did.

/** `was` is the original wording a changed run replaced ("" when the words were added). */
export type Piece = { text: string; changed: boolean; was?: string };

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Mark words in `after` that aren't part of the longest common word sequence with `before`. */
export function markChanges(before: string, after: string): Piece[] {
  const tokens = after.split(/(\s+)/); // keep whitespace so layout is preserved
  const aRaw = before.split(/\s+/).filter(Boolean);
  const aWords = aRaw.map(norm);
  const bIdx: number[] = [];
  const bWords: string[] = [];
  tokens.forEach((t, i) => {
    if (t.trim()) {
      bIdx.push(i);
      bWords.push(norm(t));
    }
  });

  const n = aWords.length;
  const m = bWords.length;
  // Too big to diff quickly in the browser: show the text without marks.
  if (n === 0 || m === 0 || n * m > 4_000_000) {
    return tokens.map((t) => ({ text: t, changed: false }));
  }

  // LCS table (rolling would lose the path, so keep it compact in a Uint16Array)
  const W = m + 1;
  const dp = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * W + j] =
        aWords[i] === bWords[j] && aWords[i] !== ""
          ? dp[(i + 1) * W + j + 1] + 1
          : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
    }
  }
  const match = new Int32Array(m).fill(-1); // index of the original word each kept word matches
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (aWords[i] === bWords[j] && aWords[i] !== "") {
      match[j] = i;
      i++;
      j++;
    } else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  // word index (in bWords) of each token, or -1 for whitespace
  const wordAt = new Int32Array(tokens.length).fill(-1);
  bIdx.forEach((tokIndex, k) => (wordAt[tokIndex] = k));
  const isChanged = (k: number) => match[k] < 0 && bWords[k] !== "";

  // Merge neighbouring changed words into one run and remember what they replaced.
  const pieces: Piece[] = [];
  let t = 0;
  while (t < tokens.length) {
    const k = wordAt[t];
    if (k < 0 || !isChanged(k)) {
      pieces.push({ text: tokens[t], changed: false });
      t++;
      continue;
    }
    let end = t; // last token of the run
    let lastK = k;
    for (let s = t + 1; s < tokens.length; s++) {
      const ks = wordAt[s];
      if (ks < 0) continue; // whitespace: keep looking
      if (!isChanged(ks)) break;
      end = s;
      lastK = ks;
    }
    let prevA = -1;
    for (let q = k - 1; q >= 0; q--) if (match[q] >= 0) { prevA = match[q]; break; }
    let nextA = n;
    for (let q = lastK + 1; q < m; q++) if (match[q] >= 0) { nextA = match[q]; break; }
    const orig = aRaw.slice(prevA + 1, nextA);
    const was = orig.length > 30 ? orig.slice(0, 30).join(" ") + " …" : orig.join(" ");
    pieces.push({ text: tokens.slice(t, end + 1).join(""), changed: true, was });
    t = end + 1;
  }
  return pieces;
}

/** Word count of each sentence: human writing mixes short and long ones, AI drafts tend to be even. */
export function sentenceRhythm(text: string): { lengths: number[]; variety: number } {
  const lengths = text
    .split(/(?<=[.!?؟])\s+|\n+/)
    .map((s) => countWords(s))
    .filter((n) => n > 0);
  if (lengths.length < 2) return { lengths, variety: 0 };
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const sd = Math.sqrt(lengths.reduce((a, b) => a + (b - mean) ** 2, 0) / lengths.length);
  return { lengths, variety: sd / mean };
}

/** Numbers and proper names in the original, and which of them are missing from the rewrite. */
export function checkFacts(before: string, after: string): { total: number; missing: string[] } {
  const lowAfter = after.toLowerCase();
  const nums = new Set(
    (before.match(/\d+(?:[.,]\d+)*%?/g) ?? []).map((n) => n.replace(/,/g, "").replace(/\.$/, ""))
  );
  const afterNums = new Set(
    (after.match(/\d+(?:[.,]\d+)*%?/g) ?? []).map((n) => n.replace(/,/g, "").replace(/\.$/, ""))
  );
  // Capitalized words that don't just start a sentence
  const starts = new Set(before.match(/(?:^|[.!?]\s+|\n)([A-Z][a-z]+)/g)?.map((s) => s.replace(/^[.!?\s]+/, "")) ?? []);
  const names = new Set(
    (before.match(/\b[A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)*/g) ?? []).filter(
      (c) => !(c.split(" ").length === 1 && starts.has(c))
    )
  );

  const missing: string[] = [];
  nums.forEach((n) => {
    if (!afterNums.has(n)) missing.push(n);
  });
  names.forEach((n) => {
    if (!lowAfter.includes(n.toLowerCase())) missing.push(n);
  });
  return { total: nums.size + names.size, missing };
}

export function countWords(t: string): number {
  return t.trim().split(/\s+/).filter(Boolean).length;
}
