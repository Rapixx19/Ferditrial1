import { Injectable, Logger, ForbiddenException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TokenGovernanceService } from '../token-governance/token-governance.service.js';
import { AiServiceException, AiTimeoutException, ConfigurationException } from '../common/exceptions/business.exception.js';

/**
 * Agent result from a single specialized agent
 */
export interface AgentResult<T = unknown> {
  agentId: string;
  agentType: AgentType;
  result: T;
  confidence: number;
  processingTimeMs: number;
  metadata?: Record<string, unknown>;
}

/**
 * Consensus result from multiple agents
 */
export interface ConsensusResult<T = unknown> {
  finalResult: T;
  confidence: number;
  consensusMethod: ConsensusMethod;
  agentResults: AgentResult<T>[];
  agreementRate: number;
  processingTimeMs: number;
  meetsAccuracyThreshold: boolean;
}

/**
 * Types of specialized agents available
 */
export enum AgentType {
  INTENT_CLASSIFIER = 'intent_classifier',
  SENTIMENT_ANALYZER = 'sentiment_analyzer',
  ENTITY_EXTRACTOR = 'entity_extractor',
  CONTEXT_ANALYZER = 'context_analyzer',
  RESPONSE_GENERATOR = 'response_generator',
  QUALITY_VALIDATOR = 'quality_validator',
  KNOWLEDGE_RETRIEVER = 'knowledge_retriever',
  CONVERSATION_PLANNER = 'conversation_planner',
  ANTI_GRAVITY = 'anti_gravity',
}

/**
 * Methods for reaching consensus among agents
 */
export enum ConsensusMethod {
  MAJORITY_VOTE = 'majority_vote',
  WEIGHTED_AVERAGE = 'weighted_average',
  HIGHEST_CONFIDENCE = 'highest_confidence',
  UNANIMOUS = 'unanimous',
  VALIDATOR_OVERRIDE = 'validator_override',
}

/**
 * Configuration for an agent in the multi-agent system
 */
export interface AgentConfig {
  type: AgentType;
  weight: number;
  minConfidence: number;
  timeoutMs: number;
  required: boolean;
  fallbackEnabled: boolean;
}

/**
 * Task definition for parallel execution
 */
export interface ParallelTask<T = unknown> {
  id: string;
  agentType: AgentType;
  execute: () => Promise<T>;
  config: AgentConfig;
}

/**
 * Multi-agent analysis request
 */
export interface MultiAgentAnalysisRequest {
  text: string;
  tenantId: string;
  context?: Record<string, unknown>;
  customerContext?: Record<string, unknown>;
  knowledgeContext?: string;
  industryBrainId?: string;
  requiredAccuracy?: number;
  maxRetries?: number;
}

/**
 * Full multi-agent analysis result
 */
export interface MultiAgentAnalysisResult {
  intent: ConsensusResult<IntentResult>;
  sentiment: ConsensusResult<SentimentResult>;
  entities: ConsensusResult<EntityResult>;
  suggestedResponse?: ConsensusResult<ResponseResult>;
  overallConfidence: number;
  meetsAccuracyThreshold: boolean;
  totalProcessingTimeMs: number;
  validationPassed: boolean;
}

interface IntentResult {
  intent: string;
  category: string;
  subIntents?: string[];
  requiresHuman: boolean;
}

interface SentimentResult {
  sentiment: 'positive' | 'neutral' | 'negative' | 'frustrated';
  emotions?: Record<string, number>;
  escalationRisk: boolean;
}

interface EntityResult {
  entities: Array<{
    type: string;
    value: string;
    normalizedValue?: string;
  }>;
  rawEntities: Record<string, string>;
}

interface ResponseResult {
  response: string;
  suggestedActions?: string[];
  requiresConfirmation: boolean;
  twimlHint?: string;
}

/** API response types for AI service endpoints */
interface IntentApiResponse {
  intent: string;
  category: string;
  sub_intents?: string[];
  requires_human?: boolean;
  confidence?: number;
}

interface SentimentApiResponse {
  sentiment: 'positive' | 'neutral' | 'negative' | 'frustrated';
  emotions?: Record<string, number>;
  escalation_risk?: boolean;
  confidence?: number;
}

interface EntityApiResponse {
  entities?: Array<{ type: string; value: string; normalizedValue?: string }>;
  raw_entities?: Record<string, string>;
  confidence?: number;
}

interface ResponseApiResponse {
  response: string;
  suggested_actions?: string[];
  requires_confirmation?: boolean;
  twiml_hint?: string;
  confidence?: number;
}

@Injectable()
export class MultiAgentService {
  private readonly logger = new Logger(MultiAgentService.name);
  private readonly aiServiceUrl: string;
  private readonly defaultAccuracyThreshold: number = 0.9; // 90% accuracy threshold

  constructor(
    private readonly configService: ConfigService,
    @Optional() private readonly tokenGovernanceService?: TokenGovernanceService,
  ) {
    const configuredUrl = this.configService.get<string>('AI_NLP_SERVICE_URL');
    if (!configuredUrl && process.env.NODE_ENV === 'production') {
      throw new ConfigurationException('AI_NLP_SERVICE_URL must be configured in production');
    }
    this.aiServiceUrl = configuredUrl || 'http://localhost:3003';
  }

  /**
   * Execute multiple agents in parallel and achieve consensus
   */
  async executeParallelAgents<T>(
    tasks: ParallelTask<T>[],
    consensusMethod: ConsensusMethod = ConsensusMethod.WEIGHTED_AVERAGE,
  ): Promise<ConsensusResult<T>> {
    const startTime = Date.now();

    // Execute all tasks in parallel with timeout handling
    const results = await Promise.allSettled(
      tasks.map(async (task) => {
        const taskStart = Date.now();
        try {
          const result = await Promise.race([
            task.execute(),
            this.createTimeout<T>(task.config.timeoutMs, task.id),
          ]);

          return {
            agentId: task.id,
            agentType: task.agentType,
            result,
            confidence: this.extractConfidence(result),
            processingTimeMs: Date.now() - taskStart,
          } as AgentResult<T>;
        } catch (error) {
          this.logger.warn(`Agent ${task.id} failed: ${error}`);
          throw error;
        }
      }),
    );

    // Filter successful results
    const successfulResults: AgentResult<T>[] = results
      .filter((r): r is PromiseFulfilledResult<AgentResult<T>> => r.status === 'fulfilled')
      .map((r) => r.value);

    // Check if we have enough results
    const requiredTasks = tasks.filter((t) => t.config.required);
    const requiredResults = successfulResults.filter((r) =>
      requiredTasks.some((t) => t.id === r.agentId),
    );

    if (requiredResults.length < requiredTasks.length) {
      this.logger.error('Not all required agents completed successfully');
      throw new AiServiceException('Required agents failed to complete');
    }

    // Reach consensus
    const consensus = this.reachConsensus(successfulResults, tasks, consensusMethod);

    return {
      ...consensus,
      processingTimeMs: Date.now() - startTime,
    };
  }

  /**
   * Perform full multi-agent analysis with parallel processing
   */
  async analyze(request: MultiAgentAnalysisRequest): Promise<MultiAgentAnalysisResult> {
    // Token governance pre-flight check
    if (this.tokenGovernanceService) {
      const estimatedTokens = this.tokenGovernanceService.estimateTokens(request.text, 'multi_agent_analysis');
      const check = await this.tokenGovernanceService.checkLimits(request.tenantId, estimatedTokens);
      if (check.aiPaused) {
        throw new ForbiddenException('AI operations paused by administrator');
      }
      if (!check.allowed) {
        throw new ForbiddenException('Token limit exceeded. Contact your administrator.');
      }
      if (check.warningMessage) {
        this.logger.warn(`Token governance warning for tenant ${request.tenantId}: ${check.warningMessage}`);
      }
    }

    const governanceStartTime = Date.now();
    const accuracyThreshold = request.requiredAccuracy ?? this.defaultAccuracyThreshold;
    const maxRetries = request.maxRetries ?? 2;

    let attempt = 0;
    let result: MultiAgentAnalysisResult | null = null;

    while (attempt < maxRetries) {
      attempt++;
      this.logger.log(`Multi-agent analysis attempt ${attempt}/${maxRetries}`);

      try {
        result = await this.performAnalysis(request, accuracyThreshold);

        if (result.meetsAccuracyThreshold && result.validationPassed) {
          this.logger.log(
            `Analysis passed accuracy threshold (${(result.overallConfidence * 100).toFixed(1)}%)`,
          );
          await this.recordMultiAgentTokenUsage(request.tenantId, request.text, governanceStartTime);
          return result;
        }

        this.logger.warn(
          `Analysis below threshold: ${(result.overallConfidence * 100).toFixed(1)}% < ${(accuracyThreshold * 100).toFixed(1)}%`,
        );
      } catch (error) {
        this.logger.error(`Analysis attempt ${attempt} failed: ${error}`);
      }
    }

    // Return best result even if below threshold
    if (result) {
      this.logger.warn('Returning result below accuracy threshold after max retries');
      await this.recordMultiAgentTokenUsage(request.tenantId, request.text, governanceStartTime);
      return result;
    }

    throw new AiServiceException('Multi-agent analysis failed after all retries');
  }

  private async recordMultiAgentTokenUsage(tenantId: string, text: string, startTime: number): Promise<void> {
    if (!this.tokenGovernanceService) return;
    try {
      const tokensUsed = this.tokenGovernanceService.estimateTokens(text, 'multi_agent_analysis');
      const durationMs = Date.now() - startTime;
      await this.tokenGovernanceService.recordTokenUsage(tenantId, 'multi_agent_analysis', tokensUsed, undefined, durationMs);
    } catch (error) {
      this.logger.warn(`Failed to record multi-agent token usage: ${error}`);
    }
  }

  /**
   * Internal method to perform the actual analysis
   */
  private async performAnalysis(
    request: MultiAgentAnalysisRequest,
    accuracyThreshold: number,
  ): Promise<MultiAgentAnalysisResult> {
    const startTime = Date.now();

    // Define parallel tasks for each analysis type
    const intentTasks = this.createIntentTasks(request);
    const sentimentTasks = this.createSentimentTasks(request);
    const entityTasks = this.createEntityTasks(request);

    // Execute all agent types in parallel
    const [intentConsensus, sentimentConsensus, entityConsensus] = await Promise.all([
      this.executeParallelAgents(intentTasks, ConsensusMethod.WEIGHTED_AVERAGE),
      this.executeParallelAgents(sentimentTasks, ConsensusMethod.MAJORITY_VOTE),
      this.executeParallelAgents(entityTasks, ConsensusMethod.WEIGHTED_AVERAGE),
    ]);

    // Generate response if intents indicate it's needed
    let responseConsensus: ConsensusResult<ResponseResult> | undefined;
    if (!intentConsensus.finalResult.requiresHuman) {
      const responseTasks = this.createResponseTasks(request, intentConsensus.finalResult);
      responseConsensus = await this.executeParallelAgents(
        responseTasks,
        ConsensusMethod.HIGHEST_CONFIDENCE,
      );
    }

    // Calculate overall confidence
    const confidences = [
      intentConsensus.confidence,
      sentimentConsensus.confidence,
      entityConsensus.confidence,
    ];
    if (responseConsensus) {
      confidences.push(responseConsensus.confidence);
    }
    const overallConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length;

    // Validate results
    const validationPassed = await this.validateResults({
      intent: intentConsensus,
      sentiment: sentimentConsensus,
      entities: entityConsensus,
      response: responseConsensus,
    });

    const meetsAccuracyThreshold = overallConfidence >= accuracyThreshold;

    return {
      intent: intentConsensus,
      sentiment: sentimentConsensus,
      entities: entityConsensus,
      suggestedResponse: responseConsensus,
      overallConfidence,
      meetsAccuracyThreshold,
      totalProcessingTimeMs: Date.now() - startTime,
      validationPassed,
    };
  }

  /**
   * Create parallel tasks for intent classification
   */
  private createIntentTasks(request: MultiAgentAnalysisRequest): ParallelTask<IntentResult>[] {
    const baseConfig: AgentConfig = {
      type: AgentType.INTENT_CLASSIFIER,
      weight: 1.0,
      minConfidence: 0.7,
      timeoutMs: 5000,
      required: true,
      fallbackEnabled: true,
    };

    return [
      {
        id: 'intent-primary',
        agentType: AgentType.INTENT_CLASSIFIER,
        config: { ...baseConfig, weight: 1.2 },
        execute: () => this.classifyIntentPrimary(request),
      },
      {
        id: 'intent-secondary',
        agentType: AgentType.INTENT_CLASSIFIER,
        config: { ...baseConfig, weight: 1.0 },
        execute: () => this.classifyIntentSecondary(request),
      },
      {
        id: 'intent-contextual',
        agentType: AgentType.CONTEXT_ANALYZER,
        config: { ...baseConfig, weight: 0.8, required: false },
        execute: () => this.classifyIntentWithContext(request),
      },
    ];
  }

  /**
   * Create parallel tasks for sentiment analysis
   */
  private createSentimentTasks(
    request: MultiAgentAnalysisRequest,
  ): ParallelTask<SentimentResult>[] {
    const baseConfig: AgentConfig = {
      type: AgentType.SENTIMENT_ANALYZER,
      weight: 1.0,
      minConfidence: 0.65,
      timeoutMs: 3000,
      required: true,
      fallbackEnabled: true,
    };

    return [
      {
        id: 'sentiment-primary',
        agentType: AgentType.SENTIMENT_ANALYZER,
        config: { ...baseConfig, weight: 1.1 },
        execute: () => this.analyzeSentimentPrimary(request),
      },
      {
        id: 'sentiment-emotion',
        agentType: AgentType.SENTIMENT_ANALYZER,
        config: { ...baseConfig, weight: 0.9 },
        execute: () => this.analyzeSentimentWithEmotions(request),
      },
    ];
  }

  /**
   * Create parallel tasks for entity extraction
   */
  private createEntityTasks(request: MultiAgentAnalysisRequest): ParallelTask<EntityResult>[] {
    const baseConfig: AgentConfig = {
      type: AgentType.ENTITY_EXTRACTOR,
      weight: 1.0,
      minConfidence: 0.75,
      timeoutMs: 4000,
      required: true,
      fallbackEnabled: true,
    };

    return [
      {
        id: 'entity-primary',
        agentType: AgentType.ENTITY_EXTRACTOR,
        config: { ...baseConfig, weight: 1.0 },
        execute: () => this.extractEntitiesPrimary(request),
      },
      {
        id: 'entity-specialized',
        agentType: AgentType.ENTITY_EXTRACTOR,
        config: { ...baseConfig, weight: 1.1, required: false },
        execute: () => this.extractEntitiesSpecialized(request),
      },
    ];
  }

  /**
   * Create parallel tasks for response generation
   */
  private createResponseTasks(
    request: MultiAgentAnalysisRequest,
    intent: IntentResult,
  ): ParallelTask<ResponseResult>[] {
    const baseConfig: AgentConfig = {
      type: AgentType.RESPONSE_GENERATOR,
      weight: 1.0,
      minConfidence: 0.8,
      timeoutMs: 6000,
      required: true,
      fallbackEnabled: true,
    };

    return [
      {
        id: 'response-primary',
        agentType: AgentType.RESPONSE_GENERATOR,
        config: { ...baseConfig, weight: 1.2 },
        execute: () => this.generateResponsePrimary(request, intent),
      },
      {
        id: 'response-knowledge',
        agentType: AgentType.RESPONSE_GENERATOR,
        config: { ...baseConfig, weight: 1.0, required: false },
        execute: () => this.generateResponseWithKnowledge(request, intent),
      },
    ];
  }

  /**
   * Reach consensus among agent results
   */
  private reachConsensus<T>(
    results: AgentResult<T>[],
    tasks: ParallelTask<T>[],
    method: ConsensusMethod,
  ): Omit<ConsensusResult<T>, 'processingTimeMs'> {
    if (results.length === 0) {
      throw new AiServiceException('No agent results available for consensus');
    }

    switch (method) {
      case ConsensusMethod.HIGHEST_CONFIDENCE:
        return this.highestConfidenceConsensus(results, tasks);
      case ConsensusMethod.WEIGHTED_AVERAGE:
        return this.weightedAverageConsensus(results, tasks);
      case ConsensusMethod.MAJORITY_VOTE:
        return this.majorityVoteConsensus(results, tasks);
      case ConsensusMethod.UNANIMOUS:
        return this.unanimousConsensus(results, tasks);
      default:
        return this.weightedAverageConsensus(results, tasks);
    }
  }

  /**
   * Select result with highest confidence
   */
  private highestConfidenceConsensus<T>(
    results: AgentResult<T>[],
    _tasks: ParallelTask<T>[],
  ): Omit<ConsensusResult<T>, 'processingTimeMs'> {
    const sorted = [...results].sort((a, b) => b.confidence - a.confidence);
    const best = sorted[0];
    const agreementRate = this.calculateAgreementRate(results);

    return {
      finalResult: best.result,
      confidence: best.confidence,
      consensusMethod: ConsensusMethod.HIGHEST_CONFIDENCE,
      agentResults: results,
      agreementRate,
      meetsAccuracyThreshold: best.confidence >= this.defaultAccuracyThreshold,
    };
  }

  /**
   * Calculate weighted average for consensus
   */
  private weightedAverageConsensus<T>(
    results: AgentResult<T>[],
    tasks: ParallelTask<T>[],
  ): Omit<ConsensusResult<T>, 'processingTimeMs'> {
    // Build a Map for O(1) lookup instead of O(n^2) .find() in loop
    const taskMap = new Map(tasks.map((t) => [t.id, t]));

    // Get weights from task configs
    const weights = results.map((r) => {
      const task = taskMap.get(r.agentId);
      return task?.config.weight ?? 1.0;
    });

    const totalWeight = weights.reduce((a, b) => a + b, 0);

    // Calculate weighted confidence
    const weightedConfidence = results.reduce((sum, result, idx) => {
      return sum + result.confidence * (weights[idx] / totalWeight);
    }, 0);

    // Select result with highest weighted score
    const weightedScores = results.map((r, idx) => ({
      result: r,
      score: r.confidence * (weights[idx] / totalWeight),
    }));
    const best = weightedScores.sort((a, b) => b.score - a.score)[0];

    const agreementRate = this.calculateAgreementRate(results);

    return {
      finalResult: best.result.result,
      confidence: weightedConfidence,
      consensusMethod: ConsensusMethod.WEIGHTED_AVERAGE,
      agentResults: results,
      agreementRate,
      meetsAccuracyThreshold: weightedConfidence >= this.defaultAccuracyThreshold,
    };
  }

  /**
   * Majority vote consensus for categorical results
   */
  private majorityVoteConsensus<T>(
    results: AgentResult<T>[],
    _tasks: ParallelTask<T>[],
  ): Omit<ConsensusResult<T>, 'processingTimeMs'> {
    // For sentiment/categorical data, count votes for each category
    const votes = new Map<string, { result: T; count: number; totalConfidence: number }>();

    for (const result of results) {
      const key = this.getResultKey(result.result);
      const existing = votes.get(key);
      if (existing) {
        existing.count++;
        existing.totalConfidence += result.confidence;
      } else {
        votes.set(key, { result: result.result, count: 1, totalConfidence: result.confidence });
      }
    }

    // Find majority
    let majority = { result: results[0].result, count: 0, totalConfidence: 0 };
    for (const [, vote] of votes) {
      if (vote.count > majority.count) {
        majority = vote;
      }
    }

    const confidence = majority.totalConfidence / majority.count;
    const agreementRate = majority.count / results.length;

    return {
      finalResult: majority.result,
      confidence,
      consensusMethod: ConsensusMethod.MAJORITY_VOTE,
      agentResults: results,
      agreementRate,
      meetsAccuracyThreshold: confidence >= this.defaultAccuracyThreshold,
    };
  }

  /**
   * Unanimous consensus - all agents must agree
   */
  private unanimousConsensus<T>(
    results: AgentResult<T>[],
    _tasks: ParallelTask<T>[],
  ): Omit<ConsensusResult<T>, 'processingTimeMs'> {
    const firstKey = this.getResultKey(results[0].result);
    const unanimous = results.every((r) => this.getResultKey(r.result) === firstKey);

    const avgConfidence = results.reduce((sum, r) => sum + r.confidence, 0) / results.length;

    return {
      finalResult: results[0].result,
      confidence: unanimous ? avgConfidence : avgConfidence * 0.5,
      consensusMethod: ConsensusMethod.UNANIMOUS,
      agentResults: results,
      agreementRate: unanimous ? 1.0 : this.calculateAgreementRate(results),
      meetsAccuracyThreshold: unanimous && avgConfidence >= this.defaultAccuracyThreshold,
    };
  }

  /**
   * Calculate agreement rate among results
   */
  private calculateAgreementRate<T>(results: AgentResult<T>[]): number {
    if (results.length <= 1) return 1.0;

    const votes = new Map<string, number>();
    for (const result of results) {
      const key = this.getResultKey(result.result);
      votes.set(key, (votes.get(key) ?? 0) + 1);
    }

    const maxVotes = Math.max(...votes.values());
    return maxVotes / results.length;
  }

  /**
   * Get a key for result comparison
   */
  private getResultKey(result: unknown): string {
    if (typeof result === 'string') return result;
    const obj = result as Record<string, unknown> | null;
    if (obj?.intent) return String(obj.intent);
    if (obj?.sentiment) return String(obj.sentiment);
    return JSON.stringify(result);
  }

  /**
   * Extract confidence from result
   */
  private extractConfidence(result: unknown): number {
    const obj = result as Record<string, unknown> | null;
    if (typeof obj?.confidence === 'number') return obj.confidence;
    return 0.8; // Default confidence if not provided
  }

  /**
   * Create a timeout promise
   */
  private createTimeout<T>(ms: number, taskId: string): Promise<T> {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new AiTimeoutException(`Agent ${taskId} timed out after ${ms}ms`)), ms);
    });
  }

  /**
   * Validate analysis results for consistency
   */
  private async validateResults(results: {
    intent: ConsensusResult<IntentResult>;
    sentiment: ConsensusResult<SentimentResult>;
    entities: ConsensusResult<EntityResult>;
    response?: ConsensusResult<ResponseResult>;
  }): Promise<boolean> {
    // Check logical consistency
    const intent = results.intent.finalResult;
    const sentiment = results.sentiment.finalResult;

    // If escalation intent, sentiment should likely be negative/frustrated
    if (intent.category === 'escalation' && sentiment.sentiment === 'positive') {
      this.logger.warn('Inconsistency: escalation intent with positive sentiment');
      return false;
    }

    // If emergency intent, escalationRisk should be true
    if (intent.intent === 'escalation.emergency' && !sentiment.escalationRisk) {
      this.logger.warn('Inconsistency: emergency intent without escalation risk');
      return false;
    }

    // Check minimum confidence thresholds
    if (results.intent.confidence < 0.6) {
      this.logger.warn('Intent confidence too low');
      return false;
    }

    if (results.sentiment.confidence < 0.5) {
      this.logger.warn('Sentiment confidence too low');
      return false;
    }

    return true;
  }

  // Agent implementation methods

  private async classifyIntentPrimary(
    request: MultiAgentAnalysisRequest,
  ): Promise<IntentResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/classify-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: request.text,
          tenant_id: request.tenantId,
          context: request.context,
          industry_brain_id: request.industryBrainId,
          model: 'primary',
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as IntentApiResponse;
      return {
        intent: data.intent,
        category: data.category,
        subIntents: data.sub_intents,
        requiresHuman: data.requires_human ?? false,
        confidence: data.confidence ?? 0.85,
      };
    } catch {
      return this.fallbackIntentClassification(request.text);
    }
  }

  private async classifyIntentSecondary(
    request: MultiAgentAnalysisRequest,
  ): Promise<IntentResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/classify-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: request.text,
          tenant_id: request.tenantId,
          context: request.context,
          industry_brain_id: request.industryBrainId,
          model: 'secondary',
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as IntentApiResponse;
      return {
        intent: data.intent,
        category: data.category,
        subIntents: data.sub_intents,
        requiresHuman: data.requires_human ?? false,
        confidence: data.confidence ?? 0.8,
      };
    } catch {
      return this.fallbackIntentClassification(request.text);
    }
  }

  private async classifyIntentWithContext(
    request: MultiAgentAnalysisRequest,
  ): Promise<IntentResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/classify-intent-contextual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: request.text,
          tenant_id: request.tenantId,
          context: request.context,
          customer_context: request.customerContext,
          industry_brain_id: request.industryBrainId,
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as IntentApiResponse;
      return {
        intent: data.intent,
        category: data.category,
        subIntents: data.sub_intents,
        requiresHuman: data.requires_human ?? false,
        confidence: data.confidence ?? 0.75,
      };
    } catch {
      return this.fallbackIntentClassification(request.text);
    }
  }

  private fallbackIntentClassification(text: string): IntentResult & { confidence: number } {
    const lowerText = text.toLowerCase();
    let intent = 'unknown';
    let category = 'unknown';

    // Check cancel/reschedule first (more specific intents)
    if (lowerText.includes('cancel')) {
      intent = 'booking.cancel';
      category = 'booking';
    } else if (lowerText.includes('reschedule') || lowerText.includes('change')) {
      intent = 'booking.reschedule';
      category = 'booking';
    } else if (
      lowerText.includes('speak') ||
      lowerText.includes('person') ||
      lowerText.includes('human')
    ) {
      intent = 'escalation.speak_to_human';
      category = 'escalation';
    } else if (
      lowerText.includes('appointment') ||
      lowerText.includes('book') ||
      lowerText.includes('schedule')
    ) {
      intent = 'booking.new';
      category = 'booking';
    }

    return {
      intent,
      category,
      requiresHuman: category === 'escalation',
      confidence: 0.6,
    };
  }

  private async analyzeSentimentPrimary(
    request: MultiAgentAnalysisRequest,
  ): Promise<SentimentResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/analyze-sentiment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: request.text,
          tenant_id: request.tenantId,
          industry_brain_id: request.industryBrainId,
          model: 'primary',
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as SentimentApiResponse;
      return {
        sentiment: data.sentiment,
        emotions: data.emotions,
        escalationRisk: data.escalation_risk ?? false,
        confidence: data.confidence ?? 0.8,
      };
    } catch {
      return { sentiment: 'neutral', escalationRisk: false, confidence: 0.5 };
    }
  }

  private async analyzeSentimentWithEmotions(
    request: MultiAgentAnalysisRequest,
  ): Promise<SentimentResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/analyze-sentiment-detailed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: request.text,
          tenant_id: request.tenantId,
          industry_brain_id: request.industryBrainId,
          include_emotions: true,
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as SentimentApiResponse;
      return {
        sentiment: data.sentiment,
        emotions: data.emotions,
        escalationRisk: data.escalation_risk ?? false,
        confidence: data.confidence ?? 0.75,
      };
    } catch {
      return { sentiment: 'neutral', escalationRisk: false, confidence: 0.5 };
    }
  }

  private async extractEntitiesPrimary(
    request: MultiAgentAnalysisRequest,
  ): Promise<EntityResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/extract-entities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: request.text,
          tenant_id: request.tenantId,
          industry_brain_id: request.industryBrainId,
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as EntityApiResponse;
      return {
        entities: data.entities ?? [],
        rawEntities: data.raw_entities ?? {},
        confidence: data.confidence ?? 0.85,
      };
    } catch {
      return { entities: [], rawEntities: {}, confidence: 0.5 };
    }
  }

  private async extractEntitiesSpecialized(
    request: MultiAgentAnalysisRequest,
  ): Promise<EntityResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/extract-entities-specialized`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: request.text,
          tenant_id: request.tenantId,
          industry_brain_id: request.industryBrainId,
          entity_types: ['date', 'time', 'phone', 'email', 'name', 'service'],
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as EntityApiResponse;
      return {
        entities: data.entities ?? [],
        rawEntities: data.raw_entities ?? {},
        confidence: data.confidence ?? 0.8,
      };
    } catch {
      return { entities: [], rawEntities: {}, confidence: 0.5 };
    }
  }

  private async generateResponsePrimary(
    request: MultiAgentAnalysisRequest,
    intent: IntentResult,
  ): Promise<ResponseResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/generate-response`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: intent.intent,
          tenant_id: request.tenantId,
          context: request.context,
          customer_context: request.customerContext,
          industry_brain_id: request.industryBrainId,
          tone: 'professional',
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as ResponseApiResponse;
      return {
        response: data.response,
        suggestedActions: data.suggested_actions,
        requiresConfirmation: data.requires_confirmation ?? false,
        twimlHint: data.twiml_hint,
        confidence: data.confidence ?? 0.85,
      };
    } catch {
      return {
        response: "I'm sorry, I couldn't process that. Would you like to speak with someone?",
        requiresConfirmation: false,
        confidence: 0.4,
      };
    }
  }

  private async generateResponseWithKnowledge(
    request: MultiAgentAnalysisRequest,
    intent: IntentResult,
  ): Promise<ResponseResult & { confidence: number }> {
    try {
      const response = await fetch(`${this.aiServiceUrl}/ai/generate-response-rag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: intent.intent,
          tenant_id: request.tenantId,
          context: request.context,
          customer_context: request.customerContext,
          knowledge_context: request.knowledgeContext,
          industry_brain_id: request.industryBrainId,
          use_rag: true,
        }),
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = (await response.json()) as ResponseApiResponse;
      return {
        response: data.response,
        suggestedActions: data.suggested_actions,
        requiresConfirmation: data.requires_confirmation ?? false,
        twimlHint: data.twiml_hint,
        confidence: data.confidence ?? 0.8,
      };
    } catch {
      return {
        response: "I'm sorry, I couldn't process that. Would you like to speak with someone?",
        requiresConfirmation: false,
        confidence: 0.4,
      };
    }
  }
}
