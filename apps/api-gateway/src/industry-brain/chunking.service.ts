import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ChunkOptions {
  chunkSize?: number; // Target chunk size in characters (default: 1000)
  chunkOverlap?: number; // Overlap between chunks (default: 200)
  minChunkSize?: number; // Minimum chunk size (default: 100)
}

export interface Chunk {
  content: string;
  index: number;
  startOffset: number;
  endOffset: number;
  metadata?: {
    pageNumber?: number;
    section?: string;
  };
}

@Injectable()
export class ChunkingService {
  private readonly logger = new Logger(ChunkingService.name);
  private readonly defaultChunkSize: number;
  private readonly defaultOverlap: number;

  constructor(private readonly configService: ConfigService) {
    this.defaultChunkSize = this.configService.get<number>('RAG_CHUNK_SIZE', 1000);
    this.defaultOverlap = this.configService.get<number>('RAG_CHUNK_OVERLAP', 200);
  }

  /**
   * Split text into chunks with semantic boundary detection
   */
  chunkText(text: string, options?: ChunkOptions): Chunk[] {
    const chunkSize = options?.chunkSize ?? this.defaultChunkSize;
    const overlap = options?.chunkOverlap ?? this.defaultOverlap;
    const minSize = options?.minChunkSize ?? 100;

    if (!text || text.trim().length === 0) {
      return [];
    }

    // Clean and normalize text
    const cleanText = this.normalizeText(text);

    // Split into paragraphs first
    const paragraphs = this.splitIntoParagraphs(cleanText);

    // Build chunks respecting paragraph boundaries
    const chunks: Chunk[] = [];
    let currentChunk = '';
    let currentStart = 0;
    let offset = 0;

    for (const paragraph of paragraphs) {
      // If adding this paragraph exceeds chunk size, save current and start new
      if (currentChunk.length + paragraph.length > chunkSize && currentChunk.length >= minSize) {
        chunks.push({
          content: currentChunk.trim(),
          index: chunks.length,
          startOffset: currentStart,
          endOffset: offset - 1,
        });

        // Start new chunk with overlap
        const overlapText = this.getOverlapText(currentChunk, overlap);
        currentChunk = overlapText + paragraph;
        currentStart = offset - overlapText.length;
      } else {
        currentChunk += (currentChunk ? '\n\n' : '') + paragraph;
      }

      offset += paragraph.length + 2; // +2 for paragraph separator
    }

    // Add final chunk (always keep if it's the only content)
    if (currentChunk.trim().length > 0 && (currentChunk.trim().length >= minSize || chunks.length === 0)) {
      chunks.push({
        content: currentChunk.trim(),
        index: chunks.length,
        startOffset: currentStart,
        endOffset: offset,
      });
    }

    if (chunks.length > 0) {
      this.logger.log(
        `Split text into ${chunks.length} chunks (avg size: ${Math.round(cleanText.length / chunks.length)} chars)`,
      );
    }
    return chunks;
  }

  /**
   * Split text with page information (for PDFs)
   */
  chunkTextWithPages(
    pages: Array<{ text: string; pageNumber: number }>,
    options?: ChunkOptions,
  ): Chunk[] {
    const chunkSize = options?.chunkSize ?? this.defaultChunkSize;
    const overlap = options?.chunkOverlap ?? this.defaultOverlap;
    const minSize = options?.minChunkSize ?? 100;

    const chunks: Chunk[] = [];
    let currentChunk = '';
    let currentPageStart = pages[0]?.pageNumber ?? 1;
    let chunkIndex = 0;

    for (const page of pages) {
      const paragraphs = this.splitIntoParagraphs(this.normalizeText(page.text));

      for (const paragraph of paragraphs) {
        if (currentChunk.length + paragraph.length > chunkSize && currentChunk.length >= minSize) {
          chunks.push({
            content: currentChunk.trim(),
            index: chunkIndex++,
            startOffset: 0,
            endOffset: currentChunk.length,
            metadata: { pageNumber: currentPageStart },
          });

          const overlapText = this.getOverlapText(currentChunk, overlap);
          currentChunk = overlapText + paragraph;
          currentPageStart = page.pageNumber;
        } else {
          currentChunk += (currentChunk ? '\n\n' : '') + paragraph;
        }
      }
    }

    // Add final chunk (always keep if it's the only content)
    if (currentChunk.trim().length > 0 && (currentChunk.trim().length >= minSize || chunks.length === 0)) {
      chunks.push({
        content: currentChunk.trim(),
        index: chunkIndex,
        startOffset: 0,
        endOffset: currentChunk.length,
        metadata: { pageNumber: currentPageStart },
      });
    }

    return chunks;
  }

  /**
   * Normalize text - clean whitespace, normalize line endings
   */
  private normalizeText(text: string): string {
    return text
      .replace(/\r\n/g, '\n') // Normalize line endings
      .replace(/\r/g, '\n')
      .replace(/\n{3,}/g, '\n\n') // Max 2 newlines
      .replace(/[ \t]+/g, ' ') // Collapse whitespace
      .trim();
  }

  /**
   * Split text into paragraphs
   */
  private splitIntoParagraphs(text: string): string[] {
    return text
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
  }

  /**
   * Get overlap text from end of chunk
   */
  private getOverlapText(text: string, overlapSize: number): string {
    if (overlapSize <= 0) {
      return '';
    }
    if (text.length <= overlapSize) {
      return text;
    }

    // Try to break at sentence boundary
    const lastPart = text.slice(-overlapSize * 2);
    const sentenceEnd = lastPart.lastIndexOf('. ');

    if (sentenceEnd > overlapSize / 2) {
      return lastPart.slice(sentenceEnd + 2);
    }

    // Fall back to word boundary
    const wordBoundary = lastPart.slice(-overlapSize).indexOf(' ');
    if (wordBoundary > 0) {
      return lastPart.slice(-overlapSize + wordBoundary + 1);
    }

    return text.slice(-overlapSize);
  }

  /**
   * Estimate token count (rough approximation: 1 token ≈ 4 chars)
   */
  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Prepend contextual header to a chunk's content before embedding.
   * This gives the embedding model richer context about what the chunk refers to,
   * significantly improving retrieval relevance.
   *
   * Example output:
   *   "Document: Pricing Guide | Type: pdf\nThe price is $50 per session..."
   */
  addContextualHeader(
    chunkContent: string,
    context: {
      documentTitle?: string;
      documentType?: string;
      section?: string;
      pageNumber?: number;
    },
  ): string {
    const parts: string[] = [];
    if (context.documentTitle) parts.push(`Document: ${context.documentTitle}`);
    if (context.documentType) parts.push(`Type: ${context.documentType}`);
    if (context.section) parts.push(`Section: ${context.section}`);
    if (context.pageNumber) parts.push(`Page: ${context.pageNumber}`);

    if (parts.length === 0) return chunkContent;

    return `${parts.join(' | ')}\n${chunkContent}`;
  }
}
