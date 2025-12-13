import type { FunctionRegistration, UserContext } from "@chatmq/shared";
import { createMetricsServer, Counter, Gauge, Histogram } from "@chatmq/shared";
import { Queue, QueueEvents, Worker } from "bullmq";
import { Redis } from "ioredis";
import type { AGClientSocket } from "socketcluster-client";
import socketClusterClient from "socketcluster-client";

import { formatErrorForClient } from "./errors/handler.js";
import { mcpExecutor } from "./mcp/executor.js";
import { OpenAIClient } from "./openai/client.js";
import { processWithTools } from "./openai/tools.js";
import type { LLMJob, ChatMessage } from "./openai/types.js";
import { bullMQRetryOptions } from "./queue/retry.js";

interface LLMConfig {
  cservHost: string;
  cservPort: number;
  redisUri: string;
  metricsPort: number;
  openaiEndpoint: string;
  openaiApiKey?: string;
  defaultModel: string;
  embeddingModel?: string;
  timeout: number;
}

// Will be initialized in createClient
let queueDepth: Gauge;
let tokensPerSecond: Gauge;
let requestLatency: Histogram;
let activeJobs: Gauge;
let errorCount: Counter;

// Redis connection for health check
let redisConnection: Redis | null = null;
// cserv socket for health check
let cservSocket: AGClientSocket | null = null;
// BullMQ worker for health check
let llmWorker: Worker<LLMJob> | null = null;

// Function definitions to register on cserv
const functions: FunctionRegistration[] = [
  { name: "chat.completions", tags: ["llm", "chat"], permissions: ["authenticated"] },
  { name: "chat.completions.stream", tags: ["llm", "chat", "streaming"], permissions: ["authenticated"] },
  { name: "embeddings.create", tags: ["llm", "embeddings"], permissions: ["authenticated"] },
  { name: "models.list", tags: ["llm", "models"], permissions: ["authenticated"] },
  { name: "metrics.get", tags: ["llm", "metrics"], permissions: ["admin"] },
];

async function createClient(config: LLMConfig): Promise<{
  socket: AGClientSocket;
  queue: Queue;
  deadLetterQueue: Queue;
  worker: Worker;
  openai: OpenAIClient;
}> {
  // Initialize metrics server with health check
  const { registry } = createMetricsServer({
    serviceName: "cllm",
    port: config.metricsPort,
    healthCheck: async () => {
      const details: Record<string, unknown> = {};
      let healthy = true;

      // Check cserv connection
      if (cservSocket) {
        if (cservSocket.state === "open") {
          details.cserv = "connected";
        } else {
          details.cserv = "disconnected";
          healthy = false;
        }
      } else {
        details.cserv = "not_initialized";
        healthy = false;
      }

      // Check Redis connection
      if (redisConnection) {
        try {
          await redisConnection.ping();
          details.redis = "connected";
        } catch {
          details.redis = "disconnected";
          healthy = false;
        }
      } else {
        details.redis = "not_initialized";
        healthy = false;
      }

      // Check BullMQ worker status
      if (llmWorker) {
        if (llmWorker.isRunning()) {
          details.worker = "running";
        } else if (llmWorker.isPaused()) {
          details.worker = "paused";
          healthy = false;
        } else {
          details.worker = "stopped";
          healthy = false;
        }
      } else {
        details.worker = "not_initialized";
        healthy = false;
      }

      return { healthy, details };
    },
  });

  // Initialize metrics using the shared registry
  queueDepth = new Gauge({
    name: "llm_queue_depth",
    help: "Current queue size",
    registers: [registry],
  });

  tokensPerSecond = new Gauge({
    name: "llm_tokens_per_second",
    help: "Processing throughput",
    registers: [registry],
  });

  requestLatency = new Histogram({
    name: "llm_request_latency",
    help: "Response time histogram",
    buckets: [0.1, 0.5, 1, 2, 5, 10],
    registers: [registry],
  });

  activeJobs = new Gauge({
    name: "llm_active_jobs",
    help: "Currently processing jobs",
    registers: [registry],
  });

  errorCount = new Counter({
    name: "llm_errors_total",
    help: "Total errors",
    registers: [registry],
  });

  // Initialize OpenAI client
  const openai = new OpenAIClient({
    baseUrl: config.openaiEndpoint,
    apiKey: config.openaiApiKey,
    defaultModel: config.defaultModel,
    embeddingModel: config.embeddingModel,
    timeout: config.timeout,
  });

  console.warn("[cllm] OpenAI client initialized:", {
    baseUrl: config.openaiEndpoint,
    defaultModel: config.defaultModel,
  });

  // Connect to Redis
  // BullMQ requires maxRetriesPerRequest: null for blocking commands
  const redis = new Redis(config.redisUri, { maxRetriesPerRequest: null });
  redisConnection = redis; // Store for health check
  console.warn("[cllm] Connected to Redis");

  // Create BullMQ queue with retry options
  const queue = new Queue<LLMJob>("llm-requests", {
    connection: redis,
    defaultJobOptions: bullMQRetryOptions,
  });

  // Create dead letter queue for failed jobs
  const deadLetterQueue = new Queue<LLMJob>("llm-requests-dlq", {
    connection: redis,
  });

  // Create QueueEvents for waiting on job completion
  // Note: QueueEvents requires a separate Redis connection
  const queueEvents = new QueueEvents("llm-requests", {
    connection: new Redis(config.redisUri, { maxRetriesPerRequest: null }),
  });

  // Create worker
  const worker = new Worker<LLMJob>(
    "llm-requests",
    async (job) => {
      const start = Date.now();
      activeJobs.inc();

      try {
        const { messages, model, options, requestId, context } = job.data;

        console.warn(`[cllm] Processing job ${job.id} (request ${requestId}) with ${messages.length} messages, attempt ${job.attemptsMade + 1}`);

        // Check if tools are enabled in options
        const enableTools = options?.tools && Array.isArray(options.tools) && options.tools.length > 0;

        let response;
        if (enableTools) {
          // Use tool execution loop
          response = await processWithTools(
            openai,
            mcpExecutor,
            {
              model: model || config.defaultModel,
              messages,
              ...options,
            },
            {
              userContext: context,
              socket,
              correlationId: requestId,
            }
          );
        } else {
          // Standard completion without tools
          response = await openai.chatCompletion({
            model: model || config.defaultModel,
            messages,
            ...options,
          });
        }

        const duration = (Date.now() - start) / 1000;
        requestLatency.observe(duration);

        // Track tokens
        if (response.usage) {
          const tokensPerSec = response.usage.total_tokens / duration;
          tokensPerSecond.set(tokensPerSec);
        }

        console.warn(`[cllm] Completed job ${job.id} in ${duration.toFixed(2)}s, tokens: ${response.usage.total_tokens}`);

        return response;
      } catch (error) {
        errorCount.inc();
        console.error(`[cllm] Error processing job ${job.id} (attempt ${job.attemptsMade + 1}):`, error);

        // If this is the last attempt, log it
        if (job.attemptsMade + 1 >= (job.opts.attempts ?? 3)) {
          console.error(`[cllm] Job ${job.id} failed after ${job.attemptsMade + 1} attempts, will be moved to DLQ`);
        }

        throw error;
      } finally {
        activeJobs.dec();
      }
    },
    { connection: redis, concurrency: 5 }
  );
  llmWorker = worker; // Store for health check

  // Handle failed jobs - move to dead letter queue
  worker.on("failed", async (job, error) => {
    if (job && job.attemptsMade >= (job.opts.attempts ?? 3)) {
      console.error(`[cllm] Moving failed job ${job.id} to dead letter queue:`, error.message);

      try {
        await deadLetterQueue.add("failed-job", job.data, {
          jobId: `dlq-${job.id}`,
          removeOnComplete: false,
          removeOnFail: false,
        });

        console.warn(`[cllm] Job ${job.id} moved to DLQ successfully`);
      } catch (dlqError) {
        console.error(`[cllm] Failed to move job ${job.id} to DLQ:`, dlqError);
      }
    }
  });

  // Update queue depth metric
  setInterval(async () => {
    const counts = await queue.getJobCounts();
    queueDepth.set((counts.waiting ?? 0) + (counts.active ?? 0));
  }, 5000);

  // Connect to cserv
  const socket = socketClusterClient.create({
    hostname: config.cservHost,
    port: config.cservPort,
  });
  cservSocket = socket; // Store for health check

  await new Promise<void>((resolve, reject) => {
    (async () => {
      for await (const event of socket.listener("connect")) {
        console.warn("[cllm] Connected to cserv:", event);
        resolve();
        break;
      }
    })();

    (async () => {
      for await (const event of socket.listener("error")) {
        console.error("[cllm] Connection error:", event.error);
        reject(event.error);
        break;
      }
    })();
  });

  // Register with cserv
  const result = await socket.invoke("register", {
    name: "cllm",
    version: "0.0.1",
    functions,
  });
  console.warn("[cllm] Registered with cserv:", result);

  // Start heartbeat
  setInterval(async () => {
    try {
      await socket.invoke("heartbeat", {});
    } catch (error) {
      console.error("[cllm] Heartbeat failed:", error);
    }
  }, 30000);

  // Register RPC handlers
  (async () => {
    for await (const request of socket.procedure("chat.completions")) {
      try {
        const { params, context } = request.data as {
          params: {
            messages: ChatMessage[];
            model?: string;
            options?: Record<string, unknown>;
            requestId: string;
          };
          context: UserContext;
        };
        const { messages, model, options, requestId } = params;

        // Add job to queue
        const job = await queue.add("chat-completion", {
          requestId,
          messages,
          model,
          options,
          context,
        });

        console.warn(`[cllm] Queued chat completion job ${job.id} for request ${requestId}`);

        // Wait for job to complete
        const result = await job.waitUntilFinished(queueEvents);

        request.end({ success: true, data: result });
      } catch (error) {
        console.error("[cllm] Error handling chat.completions:", error);
        const clientError = formatErrorForClient(error instanceof Error ? error : new Error(String(error)));
        const err = new Error(clientError.message);
        (err as Error & { code: string }).code = clientError.code;
        request.error(err);
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("models.list")) {
      try {
        console.warn("[cllm] Handling models.list request");
        const models = await openai.listModels();
        request.end({ success: true, data: models });
      } catch (error) {
        console.error("[cllm] Error handling models.list:", error);
        const clientError = formatErrorForClient(error instanceof Error ? error : new Error(String(error)));
        const err = new Error(clientError.message);
        (err as Error & { code: string }).code = clientError.code;
        request.error(err);
      }
    }
  })();

  // Register embeddings handler
  (async () => {
    for await (const request of socket.procedure("embeddings.create")) {
      try {
        const { params } = request.data as {
          params: {
            input: string | string[];
            model?: string;
          };
        };
        const { input, model } = params;

        const inputCount = Array.isArray(input) ? input.length : 1;
        console.warn(`[cllm] Handling embeddings.create request with ${inputCount} input(s)`);

        const result = await openai.embeddings({ input, model });

        console.warn(`[cllm] Generated ${result.embeddings.length} embeddings (${result.dimensions} dimensions), tokens: ${result.usage.total_tokens}`);

        request.end({ success: true, data: result });
      } catch (error) {
        console.error("[cllm] Error handling embeddings.create:", error);
        const clientError = formatErrorForClient(error instanceof Error ? error : new Error(String(error)));
        const err = new Error(clientError.message);
        (err as Error & { code: string }).code = clientError.code;
        request.error(err);
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("metrics.get")) {
      try {
        console.warn("[cllm] Handling metrics.get request");
        const metrics = await registry.metrics();
        request.end({ success: true, data: { metrics } });
      } catch (error) {
        console.error("[cllm] Error handling metrics.get:", error);
        const clientError = formatErrorForClient(error instanceof Error ? error : new Error(String(error)));
        const err = new Error(clientError.message);
        (err as Error & { code: string }).code = clientError.code;
        request.error(err);
      }
    }
  })();

  // Register streaming chat completions handler
  (async () => {
    for await (const request of socket.procedure("chat.completions.stream")) {
      try {
        const { params } = request.data as {
          params: {
            messages: ChatMessage[];
            model?: string;
            options?: Record<string, unknown>;
            requestId: string;
          };
          context: UserContext;
        };
        const { messages, model, options, requestId } = params;

        console.warn(`[cllm] Handling streaming request ${requestId} with ${messages.length} messages`);

        const channelName = `stream:${requestId}`;
        const startTime = Date.now();
        let totalTokens = 0;

        activeJobs.inc();

        try {
          await openai.streamChatCompletion(
            {
              model: model || config.defaultModel,
              messages,
              ...options,
            },
            {
              onToken: (token, index) => {
                totalTokens++;
                socket.transmit(channelName, {
                  type: "token",
                  data: { content: token, index },
                  timestamp: Date.now(),
                });
              },
              onToolCall: (toolCall, index) => {
                socket.transmit(channelName, {
                  type: "tool_call",
                  data: { toolCall, index },
                  timestamp: Date.now(),
                });
              },
              onComplete: (response, tps) => {
                const duration = (Date.now() - startTime) / 1000;
                requestLatency.observe(duration);
                tokensPerSecond.set(tps);

                socket.transmit(channelName, {
                  type: "complete",
                  data: { response, tokensPerSecond: tps },
                  timestamp: Date.now(),
                });

                console.warn(
                  `[cllm] Completed streaming request ${requestId} in ${duration.toFixed(2)}s, ` +
                    `tokens: ${totalTokens}, rate: ${tps.toFixed(2)} tokens/s`
                );

                // End the RPC request
                request.end({ success: true, requestId });
              },
              onError: (error) => {
                errorCount.inc();
                console.error(`[cllm] Error in streaming request ${requestId}:`, error);

                const clientError = formatErrorForClient(error);
                socket.transmit(channelName, {
                  type: "error",
                  data: clientError,
                  timestamp: Date.now(),
                });

                const err = new Error(clientError.message);
                (err as Error & { code: string }).code = clientError.code;
                request.error(err);
              },
            }
          );
        } finally {
          activeJobs.dec();
        }
      } catch (error) {
        errorCount.inc();
        console.error("[cllm] Error handling chat.completions.stream:", error);
        const clientError = formatErrorForClient(error instanceof Error ? error : new Error(String(error)));
        const err = new Error(clientError.message);
        (err as Error & { code: string }).code = clientError.code;
        request.error(err);
      }
    }
  })();

  return { socket, queue, deadLetterQueue, worker, openai };
}

// Main entry point
const config: LLMConfig = {
  cservHost: process.env.CSERV_HOST || "localhost",
  cservPort: parseInt(process.env.CSERV_PORT || "8000", 10),
  redisUri: process.env.REDIS_URI || "redis://localhost:6379",
  metricsPort: parseInt(process.env.METRICS_PORT || "9090", 10),
  openaiEndpoint: process.env.OPENAI_ENDPOINT || "http://10.1.3.26:8000/v1/",
  openaiApiKey: process.env.OPENAI_API_KEY,
  defaultModel: process.env.DEFAULT_MODEL || "gpt-4",
  embeddingModel: process.env.EMBEDDING_MODEL,
  timeout: parseInt(process.env.OPENAI_TIMEOUT || "60000", 10),
};

createClient(config).catch((error) => {
  console.error("[cllm] Failed to start:", error);
  process.exit(1);
});
