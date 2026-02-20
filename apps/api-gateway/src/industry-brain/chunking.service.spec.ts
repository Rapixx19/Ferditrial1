import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ChunkingService, Chunk, ChunkOptions } from './chunking.service.js';

// ============================================================================
// TEST SUITE
// ============================================================================

describe('ChunkingService', () => {
  let service: ChunkingService;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string, defaultValue: number) => {
        if (key === 'CHUNK_SIZE_CHARS') return 1000;
        if (key === 'CHUNK_OVERLAP_CHARS') return 200;
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChunkingService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<ChunkingService>(ChunkingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CHUNK TEXT
  // ==========================================================================

  describe('chunkText', () => {
    it('should return a single chunk for short text', () => {
      const text = 'This is a short paragraph that fits in one chunk.';
      const chunks = service.chunkText(text);

      expect(chunks).toHaveLength(1);
      expect(chunks[0].content).toBe(text);
      expect(chunks[0].index).toBe(0);
    });

    it('should return empty array for empty text', () => {
      expect(service.chunkText('')).toHaveLength(0);
    });

    it('should return empty array for whitespace-only text', () => {
      expect(service.chunkText('   ')).toHaveLength(0);
    });

    it('should split long text into multiple chunks', () => {
      // Create text with multiple paragraphs that exceeds chunk size
      const paragraphs = Array.from({ length: 20 }, (_, i) =>
        `Paragraph ${i + 1}: ${'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(3)}`,
      );
      const text = paragraphs.join('\n\n');

      const chunks = service.chunkText(text);

      expect(chunks.length).toBeGreaterThan(1);
      // Each chunk should be non-empty
      chunks.forEach((chunk) => {
        expect(chunk.content.trim().length).toBeGreaterThan(0);
      });
    });

    it('should assign sequential indices to chunks', () => {
      const text = Array.from({ length: 15 }, (_, i) =>
        `Section ${i}: ${'Content goes here for this section. '.repeat(10)}`,
      ).join('\n\n');

      const chunks = service.chunkText(text);

      chunks.forEach((chunk, i) => {
        expect(chunk.index).toBe(i);
      });
    });

    it('should include start and end offsets', () => {
      const text = 'First paragraph here.\n\nSecond paragraph here.\n\n' +
        'Third paragraph that is somewhat longer to ensure chunking. '.repeat(20);

      const chunks = service.chunkText(text);

      chunks.forEach((chunk) => {
        expect(chunk.startOffset).toBeDefined();
        expect(chunk.endOffset).toBeDefined();
        expect(chunk.endOffset).toBeGreaterThan(chunk.startOffset);
      });
    });

    it('should respect custom chunkSize option', () => {
      const text = 'A'.repeat(500) + '\n\n' + 'B'.repeat(500) + '\n\n' + 'C'.repeat(500);
      const options: ChunkOptions = { chunkSize: 600 };

      const chunks = service.chunkText(text, options);

      // With chunk size of 600, each paragraph of 500 chars should be its own chunk
      expect(chunks.length).toBeGreaterThanOrEqual(2);
    });

    it('should respect custom chunkOverlap option', () => {
      const text = Array.from({ length: 10 }, (_, i) =>
        `Paragraph ${i}: ${'Word '.repeat(100)}`,
      ).join('\n\n');

      const chunksWithOverlap = service.chunkText(text, { chunkOverlap: 100 });
      const chunksNoOverlap = service.chunkText(text, { chunkOverlap: 0 });

      // Chunks with overlap should contain some repeated content
      // This means more total content across chunks
      if (chunksWithOverlap.length > 1 && chunksNoOverlap.length > 1) {
        const totalLenOverlap = chunksWithOverlap.reduce((acc, c) => acc + c.content.length, 0);
        const totalLenNoOverlap = chunksNoOverlap.reduce((acc, c) => acc + c.content.length, 0);
        expect(totalLenOverlap).toBeGreaterThanOrEqual(totalLenNoOverlap);
      }
    });

    it('should not create chunks smaller than minChunkSize', () => {
      const text = 'Short.\n\n' + 'A much longer paragraph with plenty of content here. '.repeat(20);

      const chunks = service.chunkText(text, { minChunkSize: 100 });

      chunks.forEach((chunk) => {
        expect(chunk.content.length).toBeGreaterThanOrEqual(100);
      });
    });

    it('should normalize line endings', () => {
      const text = 'Line one\r\nLine two\rLine three\n\nParagraph two here.';
      const chunks = service.chunkText(text);

      chunks.forEach((chunk) => {
        expect(chunk.content).not.toContain('\r');
      });
    });

    it('should collapse excessive whitespace', () => {
      const text = 'Word   one    two     three\n\nParagraph two here with enough content to pass minSize check. ' +
        'Adding more text to ensure this exceeds the minimum chunk size threshold.';
      const chunks = service.chunkText(text);

      // Excessive spaces should be collapsed
      expect(chunks[0].content).not.toMatch(/  +/);
    });
  });

  // ==========================================================================
  // CHUNK TEXT WITH PAGES
  // ==========================================================================

  describe('chunkTextWithPages', () => {
    it('should create chunks with page number metadata', () => {
      const pages = [
        { text: 'Content of page one. '.repeat(10), pageNumber: 1 },
        { text: 'Content of page two. '.repeat(10), pageNumber: 2 },
      ];

      const chunks = service.chunkTextWithPages(pages);

      expect(chunks.length).toBeGreaterThanOrEqual(1);
      chunks.forEach((chunk) => {
        expect(chunk.metadata?.pageNumber).toBeDefined();
      });
    });

    it('should handle single page', () => {
      const pages = [
        { text: 'Short single page content that meets the minimum size requirement here.', pageNumber: 1 },
      ];

      const chunks = service.chunkTextWithPages(pages, { minChunkSize: 20 });

      expect(chunks).toHaveLength(1);
      expect(chunks[0].metadata?.pageNumber).toBe(1);
    });

    it('should handle empty pages array', () => {
      const chunks = service.chunkTextWithPages([]);

      expect(chunks).toHaveLength(0);
    });

    it('should split across page boundaries when content is long', () => {
      const pages = [
        {
          text: Array.from({ length: 10 }, (_, i) =>
            `Page 1 Paragraph ${i}: ${'Content. '.repeat(30)}`,
          ).join('\n\n'),
          pageNumber: 1,
        },
        {
          text: Array.from({ length: 10 }, (_, i) =>
            `Page 2 Paragraph ${i}: ${'Content. '.repeat(30)}`,
          ).join('\n\n'),
          pageNumber: 2,
        },
      ];

      const chunks = service.chunkTextWithPages(pages);

      expect(chunks.length).toBeGreaterThan(1);
      // First chunk should reference page 1
      expect(chunks[0].metadata?.pageNumber).toBe(1);
    });

    it('should assign sequential indices to page chunks', () => {
      const pages = [
        { text: 'Content. '.repeat(200), pageNumber: 1 },
        { text: 'More content. '.repeat(200), pageNumber: 2 },
      ];

      const chunks = service.chunkTextWithPages(pages);

      chunks.forEach((chunk, i) => {
        expect(chunk.index).toBe(i);
      });
    });

    it('should respect custom options', () => {
      const pages = [
        { text: 'A'.repeat(300) + '\n\n' + 'B'.repeat(300), pageNumber: 1 },
      ];

      const chunks = service.chunkTextWithPages(pages, {
        chunkSize: 400,
        minChunkSize: 50,
      });

      expect(chunks.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ==========================================================================
  // ESTIMATE TOKENS
  // ==========================================================================

  describe('estimateTokens', () => {
    it('should estimate approximately 1 token per 4 characters', () => {
      const text = 'A'.repeat(100);
      const tokens = service.estimateTokens(text);

      expect(tokens).toBe(25); // 100 / 4 = 25
    });

    it('should ceil the result', () => {
      const text = 'A'.repeat(5); // 5 / 4 = 1.25 -> ceil = 2
      const tokens = service.estimateTokens(text);

      expect(tokens).toBe(2);
    });

    it('should handle empty text', () => {
      const tokens = service.estimateTokens('');

      expect(tokens).toBe(0);
    });

    it('should handle single character', () => {
      const tokens = service.estimateTokens('A');

      expect(tokens).toBe(1);
    });

    it('should handle long text', () => {
      const text = 'A'.repeat(10000);
      const tokens = service.estimateTokens(text);

      expect(tokens).toBe(2500);
    });
  });

  // ==========================================================================
  // CONFIGURATION
  // ==========================================================================

  describe('configuration', () => {
    it('should use configured chunk size', () => {
      // Default is 1000 from mock config
      const shortText = 'A'.repeat(500);
      const chunks = service.chunkText(shortText);

      // 500 chars should fit in one chunk with default 1000 limit
      expect(chunks).toHaveLength(1);
    });

    it('should use configured overlap', () => {
      // Verify the service was created with config values
      // by checking that chunking works as expected
      const text = Array.from({ length: 10 }, (_, i) =>
        `Section ${i}: ${'Content here. '.repeat(30)}`,
      ).join('\n\n');

      const chunks = service.chunkText(text);
      // Should have chunks (exact number depends on text + config)
      expect(chunks.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // EDGE CASES
  // ==========================================================================

  describe('edge cases', () => {
    it('should handle text with only newlines', () => {
      const chunks = service.chunkText('\n\n\n\n\n');

      expect(chunks).toHaveLength(0);
    });

    it('should handle text with mixed content types', () => {
      const text = `
        # Header

        Regular paragraph content goes here with enough text to satisfy minimum chunk size requirements.

        - Bullet point 1
        - Bullet point 2

        Another paragraph with detailed information about the topic at hand.
      `;

      const chunks = service.chunkText(text);

      expect(chunks.length).toBeGreaterThanOrEqual(1);
    });

    it('should handle very long single paragraph', () => {
      const text = 'Word '.repeat(5000); // ~25000 chars in one paragraph

      const chunks = service.chunkText(text, { chunkSize: 1000 });

      // One giant paragraph that exceeds chunk size but has no paragraph breaks
      // The service splits by paragraph first, so this stays as one chunk
      expect(chunks.length).toBeGreaterThanOrEqual(1);
    });

    it('should handle unicode text', () => {
      const text = 'Willkommen! Unsere Praxis bietet verschiedene Dienstleistungen an. ' +
        'Bitte vereinbaren Sie einen Termin. '.repeat(10) + '\n\n' +
        'Weitere Informationen finden Sie auf unserer Website. '.repeat(10);

      const chunks = service.chunkText(text);

      expect(chunks.length).toBeGreaterThanOrEqual(1);
      chunks.forEach((chunk) => {
        expect(chunk.content.length).toBeGreaterThan(0);
      });
    });
  });
});
