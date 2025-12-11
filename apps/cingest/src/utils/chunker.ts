import type { KBChunkMetadata } from "@chatmq/shared";

/**
 * Options for text chunking
 */
export interface ChunkOptions {
  maxTokens?: number; // Target max tokens per chunk (default: 512)
  overlap?: number; // Overlap tokens between chunks (default: 50)
  preserveSentences?: boolean; // Try to break at sentence boundaries (default: true)
}

/**
 * A chunk of text with metadata
 */
export interface TextChunk {
  content: string;
  metadata: KBChunkMetadata;
  startOffset: number;
  endOffset: number;
}

/**
 * Rough token count estimation (4 chars per token)
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Find sentence boundaries in text
 */
function findSentenceBoundaries(text: string): number[] {
  const boundaries: number[] = [];
  const sentenceEnders = /[.!?]\s+/g;

  let match;
  while ((match = sentenceEnders.exec(text)) !== null) {
    boundaries.push(match.index + match[0].length);
  }

  return boundaries;
}

/**
 * Find the best split point near the target position
 */
function findBestSplitPoint(
  text: string,
  targetPos: number,
  sentenceBoundaries: number[]
): number {
  // Find sentence boundaries within a reasonable range of the target
  const range = 200; // characters
  const nearbyBoundaries = sentenceBoundaries.filter(
    (b) => b > targetPos - range && b < targetPos + range
  );

  if (nearbyBoundaries.length > 0) {
    // Find the closest boundary to the target
    let closest = nearbyBoundaries[0]!;
    let minDist = Math.abs(closest - targetPos);

    for (const boundary of nearbyBoundaries) {
      const dist = Math.abs(boundary - targetPos);
      if (dist < minDist) {
        closest = boundary;
        minDist = dist;
      }
    }

    return closest;
  }

  // Fall back to word boundary
  const beforeTarget = text.slice(0, targetPos);
  const lastSpace = beforeTarget.lastIndexOf(" ");
  if (lastSpace > targetPos - range) {
    return lastSpace + 1;
  }

  // Last resort: use target position
  return targetPos;
}

/**
 * Chunk text into segments of approximately maxTokens
 */
export function chunkText(
  text: string,
  options: ChunkOptions = {}
): TextChunk[] {
  const {
    maxTokens = 512,
    overlap = 50,
    preserveSentences = true,
  } = options;

  const chunks: TextChunk[] = [];

  // Clean and normalize text
  const cleanedText = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();

  if (!cleanedText) {
    return [];
  }

  // Estimate characters per chunk based on tokens
  const charsPerChunk = maxTokens * 4;
  const overlapChars = overlap * 4;

  // Find sentence boundaries if preserving sentences
  const sentenceBoundaries = preserveSentences
    ? findSentenceBoundaries(cleanedText)
    : [];

  let position = 0;
  let chunkIndex = 0;

  while (position < cleanedText.length) {
    // Calculate target end position
    let endPos = position + charsPerChunk;

    // If we're not at the end, try to find a good split point
    if (endPos < cleanedText.length) {
      if (preserveSentences) {
        endPos = findBestSplitPoint(cleanedText, endPos, sentenceBoundaries);
      } else {
        // Just find a word boundary
        const slice = cleanedText.slice(position, endPos + 50);
        const lastSpace = slice.lastIndexOf(" ");
        if (lastSpace > charsPerChunk * 0.8) {
          endPos = position + lastSpace;
        }
      }
    } else {
      endPos = cleanedText.length;
    }

    // Extract chunk content
    const chunkContent = cleanedText.slice(position, endPos).trim();

    if (chunkContent) {
      chunks.push({
        content: chunkContent,
        metadata: {
          chunkIndex,
        },
        startOffset: position,
        endOffset: endPos,
      });
      chunkIndex++;
    }

    // Move position, accounting for overlap
    const nextPos = endPos - overlapChars;
    position = nextPos > position ? nextPos : endPos;

    // Prevent infinite loop
    if (position >= cleanedText.length) {
      break;
    }
  }

  return chunks;
}

/**
 * Chunk text with section awareness (preserves headings as metadata)
 */
export function chunkTextWithSections(
  text: string,
  options: ChunkOptions = {}
): TextChunk[] {
  const {
    maxTokens = 512,
    overlap = 50,
  } = options;

  // Detect markdown-style headings
  const headingRegex = /^(#{1,6})\s+(.+)$/gm;
  const sections: { title: string; level: number; start: number; end: number }[] = [];

  let match;
  while ((match = headingRegex.exec(text)) !== null) {
    const titleMatch = match[2];
    const levelMatch = match[1];
    if (titleMatch && levelMatch) {
      sections.push({
        title: titleMatch.trim(),
        level: levelMatch.length,
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }

  // If no sections found, just use regular chunking
  if (sections.length === 0) {
    return chunkText(text, options);
  }

  const chunks: TextChunk[] = [];
  let chunkIndex = 0;

  // Process each section
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i]!;
    const nextSection = sections[i + 1];
    const sectionStart = section.end;
    const sectionEnd = nextSection ? nextSection.start : text.length;
    const sectionContent = text.slice(sectionStart, sectionEnd).trim();

    if (!sectionContent) {
      continue;
    }

    // Chunk this section's content
    const sectionChunks = chunkText(sectionContent, { maxTokens, overlap });

    // Add section metadata to each chunk
    for (const chunk of sectionChunks) {
      chunks.push({
        ...chunk,
        metadata: {
          ...chunk.metadata,
          sectionTitle: section.title,
          chunkIndex,
        },
        startOffset: sectionStart + chunk.startOffset,
        endOffset: sectionStart + chunk.endOffset,
      });
      chunkIndex++;
    }
  }

  // Handle any content before the first heading
  const firstSection = sections[0];
  if (firstSection && firstSection.start > 0) {
    const preamble = text.slice(0, firstSection.start).trim();
    if (preamble) {
      const preambleChunks = chunkText(preamble, { maxTokens, overlap });
      // Prepend to chunks array
      const preambleWithMeta = preambleChunks.map((chunk, idx) => ({
        ...chunk,
        metadata: {
          ...chunk.metadata,
          chunkIndex: idx,
        },
      }));
      chunks.unshift(...preambleWithMeta);
      // Re-index all chunks
      chunks.forEach((chunk, idx) => {
        chunk.metadata.chunkIndex = idx;
      });
    }
  }

  return chunks;
}
