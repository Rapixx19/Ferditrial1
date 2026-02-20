import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

export interface KnowledgeSearchResult {
  id: string;
  category: string;
  question: string | null;
  answer: string;
  relevanceScore: number;
}

export interface IndustryContext {
  industryName: string;
  terminology: Record<string, string>;
  complianceRules: string[];
  commonFAQs: KnowledgeSearchResult[];
  scripts: Record<string, string>;
}

@Injectable()
export class KnowledgeService {
  private readonly logger = new Logger(KnowledgeService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get industry context for building AI system prompts
   */
  async getIndustryContext(industryId: string): Promise<IndustryContext | null> {
    const industry = await this.prisma.industry.findUnique({
      where: { id: industryId },
      include: {
        knowledgeEntries: {
          where: { active: true },
          orderBy: { priority: 'desc' },
        },
      },
    });

    if (!industry) {
      return null;
    }

    const terminology = (industry.terminology as Record<string, string>) || {};
    const complianceRules = (industry.complianceRules as { rules?: string[] })?.rules || [];

    // Group knowledge entries by category
    const faqs = industry.knowledgeEntries
      .filter((e) => e.category === 'faq')
      .map((e) => ({
        id: e.id,
        category: e.category,
        question: e.question,
        answer: e.answer,
        relevanceScore: 1.0,
      }));

    const scripts: Record<string, string> = {};
    industry.knowledgeEntries
      .filter((e) => e.category === 'script')
      .forEach((e) => {
        if (e.question) {
          scripts[e.question] = e.answer;
        }
      });

    return {
      industryName: industry.name,
      terminology,
      complianceRules,
      commonFAQs: faqs,
      scripts,
    };
  }

  /**
   * Search knowledge base for relevant information
   * Uses keyword matching (can be enhanced with vector search later)
   */
  async searchKnowledge(
    industryId: string,
    query: string,
    limit = 5,
  ): Promise<KnowledgeSearchResult[]> {
    // Normalize query for searching
    const searchTerms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((term) => term.length > 2);

    // Get all active knowledge entries for this industry
    const entries = await this.prisma.industryKnowledge.findMany({
      where: {
        industryId,
        active: true,
      },
      orderBy: { priority: 'desc' },
    });

    // Score each entry based on keyword matches
    const scoredEntries = entries.map((entry) => {
      let score = 0;
      const searchText =
        `${entry.question || ''} ${entry.answer} ${entry.keywords.join(' ')}`.toLowerCase();

      // Check each search term
      for (const term of searchTerms) {
        if (searchText.includes(term)) {
          score += 1;
        }
        // Boost if keyword is an exact match
        if (entry.keywords.some((k) => k.toLowerCase() === term)) {
          score += 2;
        }
      }

      // Boost by priority
      score += entry.priority * 0.1;

      return {
        id: entry.id,
        category: entry.category,
        question: entry.question,
        answer: entry.answer,
        relevanceScore: score,
      };
    });

    // Sort by score and return top results
    return scoredEntries
      .filter((e) => e.relevanceScore > 0)
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, limit);
  }

  /**
   * Build an enhanced system prompt with industry knowledge
   */
  async buildIndustryPrompt(industryId: string, basePrompt: string): Promise<string> {
    const context = await this.getIndustryContext(industryId);

    if (!context) {
      return basePrompt;
    }

    let enhancedPrompt = basePrompt;

    // Add industry context
    enhancedPrompt += `\n\n## Industry: ${context.industryName}\n`;

    // Add terminology
    if (Object.keys(context.terminology).length > 0) {
      enhancedPrompt += '\n### Industry Terminology:\n';
      for (const [term, definition] of Object.entries(context.terminology)) {
        enhancedPrompt += `- **${term}**: ${definition}\n`;
      }
    }

    // Add compliance rules
    if (context.complianceRules.length > 0) {
      enhancedPrompt += '\n### Compliance Requirements (MUST FOLLOW):\n';
      for (const rule of context.complianceRules) {
        enhancedPrompt += `- ${rule}\n`;
      }
    }

    // Add common FAQs as reference
    if (context.commonFAQs.length > 0) {
      enhancedPrompt += '\n### Common Questions & Answers:\n';
      for (const faq of context.commonFAQs.slice(0, 10)) {
        if (faq.question) {
          enhancedPrompt += `Q: ${faq.question}\nA: ${faq.answer}\n\n`;
        }
      }
    }

    return enhancedPrompt;
  }

  /**
   * Get relevant knowledge for a specific customer query during a call
   */
  async getRelevantKnowledge(industryId: string, customerQuery: string): Promise<string | null> {
    const results = await this.searchKnowledge(industryId, customerQuery, 3);

    if (results.length === 0) {
      return null;
    }

    // Format the results for the AI
    let knowledge = 'Relevant information from our knowledge base:\n';
    for (const result of results) {
      if (result.question) {
        knowledge += `\nQ: ${result.question}\nA: ${result.answer}\n`;
      } else {
        knowledge += `\n${result.answer}\n`;
      }
    }

    return knowledge;
  }

  /**
   * Add a new knowledge entry
   */
  async addKnowledgeEntry(data: {
    industryId: string;
    category: string;
    question?: string;
    answer: string;
    keywords?: string[];
    priority?: number;
  }) {
    return this.prisma.industryKnowledge.create({
      data: {
        industryId: data.industryId,
        category: data.category,
        question: data.question,
        answer: data.answer,
        keywords: data.keywords || [],
        priority: data.priority || 0,
      },
    });
  }

  /**
   * Bulk import knowledge entries for an industry
   */
  async bulkImportKnowledge(
    industryId: string,
    entries: Array<{
      category: string;
      question?: string;
      answer: string;
      keywords?: string[];
      priority?: number;
    }>,
  ) {
    const results = await this.prisma.industryKnowledge.createMany({
      data: entries.map((entry) => ({
        industryId,
        category: entry.category,
        question: entry.question,
        answer: entry.answer,
        keywords: entry.keywords || [],
        priority: entry.priority || 0,
      })),
    });

    this.logger.log(`Imported ${results.count} knowledge entries for industry ${industryId}`);
    return results;
  }
}
