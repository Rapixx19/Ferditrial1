import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { IndustryBrainService } from '../../industry-brain/industry-brain.service.js';
import { RagService } from '../../industry-brain/rag.service.js';
import { VapiToolsCommonService, ToolResult } from './vapi-tools-common.service.js';

export interface KnowledgeQueryResult extends ToolResult {
  answer?: string;
  sources?: Array<{
    documentId: string;
    pageNumber?: number;
    preview: string;
  }>;
}

@Injectable()
export class VapiKnowledgeToolsService {
  private readonly logger = new Logger(VapiKnowledgeToolsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly commonService: VapiToolsCommonService,
    @Optional() private readonly industryBrainService?: IndustryBrainService,
    @Optional() private readonly ragService?: RagService,
  ) {}

  /**
   * Query the Industry Brain knowledge base using RAG
   */
  async queryKnowledge(vapiCallId: string, query: string): Promise<KnowledgeQueryResult> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord) {
        return { success: false, message: 'Could not identify the business.' };
      }

      if (!this.ragService || !this.industryBrainService) {
        return {
          success: false,
          message: "I don't have access to the knowledge base right now. Let me help you in another way.",
        };
      }

      let industryBrainId: string | undefined;

      const vapiCall = await this.prisma.vapiCall.findUnique({
        where: { vapiCallId },
      });

      if (vapiCall?.metadata) {
        const metadata = vapiCall.metadata as Record<string, unknown>;
        industryBrainId = metadata.industryBrainId as string | undefined;
      }

      if (!industryBrainId) {
        const brain = await this.industryBrainService.getIndustryBrainForTenant(
          callRecord.tenantId,
        );
        if (brain?.id) {
          industryBrainId = brain.id;
        }
      }

      if (!industryBrainId) {
        return {
          success: true,
          message:
            "I don't have specific information about that in my knowledge base. Is there something else I can help you with?",
        };
      }

      const ragContext = await this.ragService.getRelevantContext(
        query,
        industryBrainId,
        callRecord.tenantId,
        { maxChunks: 3, maxTokens: 1000 },
      );

      if (!ragContext.context || ragContext.sources.length === 0) {
        return {
          success: true,
          message:
            "I couldn't find specific information about that in our knowledge base. Would you like me to connect you with someone who can help?",
        };
      }

      const formattedContext = this.formatKnowledgeForVoice(ragContext.context);

      this.logger.log(
        `RAG query for "${query.substring(0, 50)}..." returned ${ragContext.sources.length} sources`,
      );

      return {
        success: true,
        answer: formattedContext,
        sources: ragContext.sources.map((s) => ({
          documentId: s.documentId,
          pageNumber: s.pageNumber,
          preview: s.preview,
        })),
        message: formattedContext,
        data: {
          query,
          sourcesCount: ragContext.sources.length,
        },
      };
    } catch (error) {
      this.logger.error(`Knowledge query error: ${error}`);
      return {
        success: false,
        message:
          "I'm having trouble accessing our information right now. Would you like me to help with something else?",
      };
    }
  }

  /**
   * Format knowledge base content for voice response
   * Cleans up text for better voice synthesis
   */
  private formatKnowledgeForVoice(context: string): string {
    // Remove source citations like [Source: Page X]
    let formatted = context.replace(/\[Source: Page \d+\]\n?/g, '');

    // Remove markdown-style separators
    formatted = formatted.replace(/---\n?/g, ' ');

    // Clean up multiple newlines
    formatted = formatted.replace(/\n{2,}/g, '. ');
    formatted = formatted.replace(/\n/g, ' ');

    // Clean up multiple spaces
    formatted = formatted.replace(/\s{2,}/g, ' ');

    // Truncate if too long for voice (aim for ~30 seconds of speech)
    const maxLength = 500;
    if (formatted.length > maxLength) {
      const truncated = formatted.substring(0, maxLength);
      const lastSentence = truncated.lastIndexOf('.');
      if (lastSentence > maxLength * 0.7) {
        formatted = truncated.substring(0, lastSentence + 1);
      } else {
        formatted = truncated + '...';
      }
    }

    return formatted.trim();
  }
}
