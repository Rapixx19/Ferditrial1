import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Service for generating AI summaries of knowledge documents using OpenAI
 */
@Injectable()
export class SummarizationService {
  private readonly logger = new Logger(SummarizationService.name);
  private readonly openaiApiKey: string;
  private readonly summarizationModel: string;

  constructor(private readonly configService: ConfigService) {
    this.openaiApiKey = this.configService.get<string>('OPENAI_API_KEY', '');
    this.summarizationModel = this.configService.get<string>(
      'OPENAI_SUMMARIZATION_MODEL',
      'gpt-4o-mini',
    );
  }

  /**
   * Check if the summarization service is properly configured
   */
  isConfigured(): boolean {
    return !!this.openaiApiKey;
  }

  /**
   * Generate a concise summary of a document's content
   * Returns null if not configured, no text provided, or text is base64-encoded binary
   */
  async generateSummary(title: string, extractedText: string | null): Promise<string | null> {
    if (!this.isConfigured()) {
      this.logger.warn('OpenAI API key not configured, skipping summary generation');
      return null;
    }

    if (!extractedText || extractedText.trim().length === 0) {
      return null;
    }

    // Skip base64-encoded binary content (same check as createSearchableText)
    const isBase64 =
      extractedText.length > 100 && /^[A-Za-z0-9+/=]+$/.test(extractedText.substring(0, 100));
    if (isBase64) {
      return null;
    }

    try {
      // Truncate to 12,000 chars to stay within token limits
      const truncatedText =
        extractedText.length > 12000 ? extractedText.substring(0, 12000) : extractedText;

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: this.summarizationModel,
          messages: [
            {
              role: 'system',
              content:
                'You are a document summarization assistant. Produce a clear, concise summary (2-4 paragraphs) highlighting key facts, policies, procedures. Do not include preambles like "This document...".',
            },
            {
              role: 'user',
              content: `Document title: ${title}\n\nContent:\n${truncatedText}`,
            },
          ],
          max_tokens: 500,
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`OpenAI API error: ${response.status} - ${errorBody}`);
      }

      interface ChatCompletionResponse {
        choices: Array<{
          message: {
            content: string;
          };
        }>;
      }

      const data = (await response.json()) as ChatCompletionResponse;
      const summary = data.choices?.[0]?.message?.content?.trim() || null;

      if (summary) {
        this.logger.debug(`Generated summary for document: ${title}`);
      }

      return summary;
    } catch (error) {
      this.logger.error(
        `Failed to generate summary: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      return null;
    }
  }
}
