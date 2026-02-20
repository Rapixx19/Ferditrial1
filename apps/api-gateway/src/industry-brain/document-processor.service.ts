import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { EmbeddingService } from './embedding.service.js';
import { ChunkingService, Chunk } from './chunking.service.js';
import { VectorStoreService } from './vector-store.service.js';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';

// =============================================================================
// File Size Limit Constants
// =============================================================================

/** Maximum file size for document uploads (50MB) */
export const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB in bytes

/** Maximum extracted text length (5MB of text) */
export const MAX_EXTRACTED_TEXT_LENGTH = 5 * 1024 * 1024; // 5MB in characters

/** Human-readable file size limit for error messages */
export const MAX_FILE_SIZE_MB = 50;

/** Human-readable extracted text limit for error messages */
export const MAX_EXTRACTED_TEXT_MB = 5;

/** Maximum number of chunks per document (prevent memory issues) */
export const MAX_CHUNKS = 10000;

/** Maximum size per chunk (100KB) */
export const MAX_CHUNK_SIZE = 100000;

// Backward compatibility aliases (exported for use in other modules)
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE;
export const MAX_TEXT_LENGTH = MAX_EXTRACTED_TEXT_LENGTH;

export interface ProcessingResult {
  documentId: string;
  chunksCreated: number;
  status: 'completed' | 'failed';
  error?: string;
}

export interface ProcessingProgress {
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  chunksTotal: number;
  chunksProcessed: number;
  error?: string;
}

@Injectable()
export class DocumentProcessorService {
  private readonly logger = new Logger(DocumentProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: EmbeddingService,
    private readonly chunkingService: ChunkingService,
    private readonly vectorStore: VectorStoreService,
  ) {}

  /**
   * Process a document - extract text, chunk, embed, and store
   */
  async processDocument(
    documentId: string,
    fileBuffer: Buffer,
    mimeType: string,
  ): Promise<ProcessingResult> {
    this.logger.log(`Processing document ${documentId} (${mimeType})`);

    // Validate file size before processing
    this.validateFileSize(fileBuffer);

    // Create or update indexing job
    const job = await this.createOrUpdateJob(documentId, 'processing');

    try {
      // 1. Extract text from document
      const rawExtractedText = await this.extractText(fileBuffer, mimeType);

      // 2. Sanitize extracted text
      const extractedText = this.sanitizeText(rawExtractedText);

      if (!extractedText || extractedText.trim().length === 0) {
        throw new Error('No text could be extracted from document');
      }

      // 3. Validate extracted text length
      this.validateTextLength(extractedText);

      // 4. Get document info (industry brain, tenant)
      const document = await this.prisma.knowledgeDocument.findUnique({
        where: { id: documentId },
        include: { industry: true, tenant: true },
      });

      if (!document) {
        throw new Error('Document not found');
      }

      // Find the industry brain for this document's industry
      const industryBrain = document.industryId
        ? await this.prisma.industryBrain.findUnique({
            where: { industryId: document.industryId },
          })
        : null;

      // 5. Chunk the text
      const chunks = this.chunkingService.chunkText(extractedText);

      // 6. Validate number of chunks
      this.validateChunkCount(chunks.length);

      // 7. Sanitize chunk content and enforce size limits
      const sanitizedChunks = chunks.map((chunk) => ({
        ...chunk,
        content: this.limitChunkSize(chunk.content),
      }));

      await this.updateJobProgress(job.id, {
        chunksTotal: sanitizedChunks.length,
        progress: 10,
      });

      // 8. Add contextual headers then generate embeddings in batches
      const batchSize = 20;
      const chunksWithEmbeddings: Array<Chunk & { embedding: number[] }> = [];
      const docTitle = document.title;
      const docType = document.type ?? undefined;

      for (let i = 0; i < sanitizedChunks.length; i += batchSize) {
        const batch = sanitizedChunks.slice(i, i + batchSize);
        const texts = batch.map((c) =>
          this.chunkingService.addContextualHeader(c.content, {
            documentTitle: docTitle,
            documentType: docType,
            pageNumber: c.metadata?.pageNumber as number | undefined,
            section: c.metadata?.section as string | undefined,
          }),
        );

        const embeddings = await this.embeddingService.generateEmbeddings(texts);

        for (let j = 0; j < batch.length; j++) {
          chunksWithEmbeddings.push({
            ...batch[j],
            embedding: embeddings[j].embedding,
          });
        }

        // Update progress
        const progress = Math.round(10 + (i / sanitizedChunks.length) * 80);
        await this.updateJobProgress(job.id, {
          chunksProcessed: chunksWithEmbeddings.length,
          progress,
        });
      }

      // 9. Store chunks in vector store
      await this.vectorStore.storeChunks(
        chunksWithEmbeddings.map((chunk) => ({
          documentId,
          industryBrainId: industryBrain?.id,
          tenantId: document.tenantId || undefined,
          content: chunk.content,
          chunkIndex: chunk.index,
          pageNumber: chunk.metadata?.pageNumber,
          metadata: chunk.metadata || {},
          embedding: chunk.embedding,
        })),
      );

      // 10. Update document with extracted text
      await this.prisma.knowledgeDocument.update({
        where: { id: documentId },
        data: {
          extractedText,
          embeddedAt: new Date(),
          embeddingModel: this.embeddingService.getModel(),
        },
      });

      // 11. Mark job as completed
      await this.updateJobProgress(job.id, {
        status: 'completed',
        progress: 100,
        chunksProcessed: sanitizedChunks.length,
      });

      this.logger.log(`Document ${documentId} processed: ${sanitizedChunks.length} chunks created`);

      return {
        documentId,
        chunksCreated: sanitizedChunks.length,
        status: 'completed',
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to process document ${documentId}: ${errorMessage}`);

      await this.updateJobProgress(job.id, {
        status: 'failed',
        error: errorMessage,
      });

      return {
        documentId,
        chunksCreated: 0,
        status: 'failed',
        error: errorMessage,
      };
    }
  }

  /**
   * Extract text from document based on mime type
   */
  private async extractText(buffer: Buffer, mimeType: string): Promise<string> {
    switch (mimeType) {
      case 'application/pdf':
        return this.extractPdfText(buffer);

      case 'text/plain':
        return buffer.toString('utf-8');

      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return this.extractDocxText(buffer);

      default:
        throw new Error(`Unsupported file type: ${mimeType}`);
    }
  }

  /**
   * Extract text from PDF using pdf-parse
   */
  private async extractPdfText(buffer: Buffer): Promise<string> {
    try {
      const data = await pdfParse(buffer);
      return data.text;
    } catch (error) {
      this.logger.error(`PDF extraction failed: ${error}`);
      throw new Error('Failed to extract text from PDF');
    }
  }

  /**
   * Extract text from DOCX
   */
  private async extractDocxText(buffer: Buffer): Promise<string> {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } catch (error) {
      this.logger.error(`DOCX extraction failed: ${error}`);
      throw new Error('Failed to extract text from DOCX');
    }
  }

  /**
   * Get processing progress for a document
   */
  async getProgress(documentId: string): Promise<ProcessingProgress | null> {
    const job = await this.prisma.indexingJob.findFirst({
      where: { documentId },
      orderBy: { createdAt: 'desc' },
    });

    if (!job) {
      return null;
    }

    return {
      status: job.status as ProcessingProgress['status'],
      progress: job.progress,
      chunksTotal: job.chunksTotal,
      chunksProcessed: job.chunksProcessed,
      error: job.error || undefined,
    };
  }

  /**
   * Reprocess a failed document
   */
  async reprocessDocument(
    documentId: string,
    fileBuffer: Buffer,
    mimeType: string,
  ): Promise<ProcessingResult> {
    // Delete existing chunks
    await this.vectorStore.deleteByDocument(documentId);

    // Process again
    return this.processDocument(documentId, fileBuffer, mimeType);
  }

  /**
   * Create or update indexing job
   */
  private async createOrUpdateJob(documentId: string, status: string) {
    return this.prisma.indexingJob.upsert({
      where: {
        // Use a composite key or find existing
        id: (await this.findExistingJobId(documentId)) || 'new',
      },
      create: {
        documentId,
        status,
        startedAt: new Date(),
      },
      update: {
        status,
        progress: 0,
        chunksTotal: 0,
        chunksProcessed: 0,
        error: null,
        startedAt: new Date(),
        completedAt: null,
      },
    });
  }

  private async findExistingJobId(documentId: string): Promise<string | undefined> {
    const job = await this.prisma.indexingJob.findFirst({
      where: { documentId },
      orderBy: { createdAt: 'desc' },
    });
    return job?.id;
  }

  /**
   * Update job progress
   */
  private async updateJobProgress(
    jobId: string,
    update: Partial<{
      status: string;
      progress: number;
      chunksTotal: number;
      chunksProcessed: number;
      error: string;
    }>,
  ) {
    await this.prisma.indexingJob.update({
      where: { id: jobId },
      data: {
        ...update,
        ...(update.status === 'completed' ? { completedAt: new Date() } : {}),
      },
    });
  }

  // ==================== VALIDATION METHODS ====================

  /**
   * Validate file buffer size
   */
  private validateFileSize(buffer: Buffer): void {
    if (buffer.length > MAX_FILE_SIZE) {
      const sizeMB = (buffer.length / (1024 * 1024)).toFixed(2);
      this.logger.warn(`Document rejected: size ${sizeMB}MB exceeds limit of ${MAX_FILE_SIZE_MB}MB`);
      throw new BadRequestException(
        `File size (${sizeMB}MB) exceeds maximum limit of ${MAX_FILE_SIZE_MB}MB`,
      );
    }
  }

  /**
   * Validate extracted text length
   */
  private validateTextLength(text: string): void {
    const byteLength = Buffer.byteLength(text, 'utf-8');
    if (byteLength > MAX_EXTRACTED_TEXT_LENGTH) {
      const sizeMB = (byteLength / (1024 * 1024)).toFixed(2);
      this.logger.warn(`Extracted text rejected: size ${sizeMB}MB exceeds limit of ${MAX_EXTRACTED_TEXT_MB}MB`);
      throw new BadRequestException(
        `Extracted text length (${sizeMB}MB) exceeds maximum limit of ${MAX_EXTRACTED_TEXT_MB}MB. Consider splitting the document into smaller parts.`,
      );
    }
  }

  /**
   * Validate number of chunks to prevent memory issues
   */
  private validateChunkCount(count: number): void {
    if (count > MAX_CHUNKS) {
      this.logger.warn(`Document rejected: ${count} chunks exceeds limit of ${MAX_CHUNKS}`);
      throw new BadRequestException(
        `Document generates too many chunks (${count}). Maximum allowed is ${MAX_CHUNKS}. Consider splitting the document.`,
      );
    }
  }

  // ==================== SANITIZATION METHODS ====================

  /**
   * Sanitize extracted text:
   * - Validate UTF-8 encoding
   * - Strip null bytes
   * - Normalize unicode
   */
  private sanitizeText(text: string): string {
    if (!text) {
      return '';
    }

    // Validate UTF-8 encoding by re-encoding
    const validatedText = this.validateUtf8(text);

    // Strip null bytes (common in corrupted documents)
    const withoutNulls = validatedText.replace(/\0/g, '');

    // Normalize unicode (NFC form for consistent comparison)
    const normalized = withoutNulls.normalize('NFC');

    // Remove other control characters except newlines and tabs
    // eslint-disable-next-line no-control-regex -- Intentionally removing control characters
    const sanitized = normalized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    return sanitized;
  }

  /**
   * Validate and fix UTF-8 encoding
   * Re-encodes text to ensure valid UTF-8, replacing invalid sequences
   */
  private validateUtf8(text: string): string {
    try {
      // Encode to buffer and decode back to ensure valid UTF-8
      const buffer = Buffer.from(text, 'utf-8');
      return buffer.toString('utf-8');
    } catch (_error) {
      this.logger.warn('UTF-8 validation failed, attempting to recover text');
      // Fallback: replace invalid characters
      return text.replace(/[\uFFFD]/g, '');
    }
  }

  /**
   * Limit chunk size to prevent oversized chunks
   */
  private limitChunkSize(content: string): string {
    if (content.length <= MAX_CHUNK_SIZE) {
      return content;
    }

    this.logger.warn(`Chunk truncated from ${content.length} to ${MAX_CHUNK_SIZE} characters`);

    // Truncate at word boundary if possible
    const truncated = content.substring(0, MAX_CHUNK_SIZE);
    const lastSpace = truncated.lastIndexOf(' ');

    if (lastSpace > MAX_CHUNK_SIZE * 0.8) {
      return truncated.substring(0, lastSpace) + '...';
    }

    return truncated + '...';
  }
}
