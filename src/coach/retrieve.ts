// Small BM25 retrieval over knowledge chunks (same approach as Snapo's coach).

export interface Chunk { source: string; text: string }

const STOP = new Set("the a an and or of to in on at for is are be with from this that it as by you your my i me do does can should".split(" "));
const tokenize = (s: string) => s.toLowerCase().replace(/[^a-z0-9%\s]/g, " ").split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t));

export function retrieve(chunks: Chunk[], query: string, k = 3): Chunk[] {
  const q = tokenize(query);
  if (!q.length || !chunks.length) return [];
  const docs = chunks.map((c) => tokenize(c.source + " " + c.text));
  const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length;
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const scored = docs.map((d, i) => {
    const tf = new Map<string, number>();
    for (const t of d) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const t of q) {
      const f = tf.get(t) ?? 0;
      if (!f) continue;
      const n = df.get(t) ?? 0;
      score += Math.log(1 + (docs.length - n + 0.5) / (n + 0.5)) * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (d.length / avg))));
    }
    return { i, score };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, k).map((s) => chunks[s.i]);
}
