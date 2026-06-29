import { encode, decode } from "gpt-3-encoder";

export type ChunkingMode = "token" | "paragraph" | "hybrid";

type ChunkingOptions = {
  maxTokens?: number;
  overlapTokens?: number;
  mode?: ChunkingMode;
};

// Split text into pieces based on mode
const splitIntoPieces = (text: string, mode: ChunkingMode): string[] => {
  if (mode === "paragraph") {
    return text.split(/\n\s*\n+/);
  }
  if (mode === "hybrid") {
    // Split on paragraphs first, then split large paragraphs on sentence boundaries
    const paragraphs = text.split(/\n\s*\n+/);
    const pieces: string[] = [];
    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) continue;
      // If paragraph is short enough on its own, keep it whole
      if (encode(trimmed).length <= 100) {
        pieces.push(trimmed);
      } else {
        // Break large paragraphs into sentences
        const sentences = trimmed.split(/(?<=[.?!])\s+/);
        pieces.push(...sentences);
      }
    }
    return pieces;
  }
  // Default: token mode — split on sentence boundaries
  return text.split(/(?<=[.?!])\s+/);
};

// Token-based chunking
const splitIntoChunksByTokens = (text: string, options: ChunkingOptions = {}) => {
  const maxTokens = options.maxTokens ?? 2000;
  const overlapTokens = Math.max(0, options.overlapTokens ?? 200);
  const mode: ChunkingMode = options.mode ?? "token";

  const pieces = splitIntoPieces(text, mode)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let window = "";

  for (const piece of pieces) {
    const candidate = (window + " " + piece).trim();
    const candidateTokens = encode(candidate).length;

    if (candidateTokens > maxTokens) {
      if (!window.trim()) {
        // Single piece exceeds limit — force split by tokens
        const tokens = encode(piece);
        for (let i = 0; i < tokens.length; i += Math.max(1, maxTokens - overlapTokens)) {
          const slice = tokens.slice(i, i + maxTokens);
          const decoded = decode(slice).trim();
          if (decoded) chunks.push(decoded);
        }
        window = "";
        continue;
      }
      chunks.push(window.trim());
      const overlap = overlapTokens > 0 ? encode(window).slice(-overlapTokens) : [];
      window = `${decode(overlap)} ${piece}`.trim();
    } else {
      window = candidate;
    }
  }

  if (window.trim()) chunks.push(window.trim());
  return chunks;
};

export { splitIntoChunksByTokens };
