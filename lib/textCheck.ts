// Client-side checks that show users what the rewrite did.

export type Piece = { text: string; changed: boolean };

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Mark words in `after` that aren't part of the longest common word sequence with `before`. */
export function markChanges(before: string, after: string): Piece[] {
  const tokens = after.split(/(\s+)/); // keep whitespace so layout is preserved
  const aWords = before.split(/\s+/).filter(Boolean).map(norm);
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
  const kept = new Uint8Array(m);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (aWords[i] === bWords[j] && aWords[i] !== "") {
      kept[j] = 1;
      i++;
      j++;
    } else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const changedAt = new Set<number>();
  bIdx.forEach((tokIndex, k) => {
    if (!kept[k] && bWords[k] !== "") changedAt.add(tokIndex);
  });
  return tokens.map((t, idx) => ({ text: t, changed: changedAt.has(idx) }));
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
