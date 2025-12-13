import type { FunctionRegistration } from "@chatmq/shared";
import { createServiceClient, registerHandler, createMetricsServer, Counter, Gauge } from "@chatmq/shared";
import type { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";

import { getConfigFromEnv, type IngestConfig } from "./config.js";
import type { KBIngestionJob } from "./queue/kb-ingestion.js";
import {
  createKBIngestionQueue,
  createKBIngestionWorker,
} from "./queue/kb-ingestion.js";
import { DataClient } from "./rpc/data-client.js";

// Redis connection for health check
let redisConnection: Redis | null = null;
// cserv connection checker for health check
let checkCservConnection: (() => boolean) | null = null;
// BullMQ worker for health check
let ingestWorker: Worker<KBIngestionJob> | null = null;

// Function definitions to register on cserv
const functions: FunctionRegistration[] = [
  {
    name: "ingest.queue.add",
    tags: ["ingest", "queue"],
    permissions: ["service"],
    description: "Add document to ingestion queue (internal)",
  },
];

interface IngestAddJobParams {
  documentId: string;
  userId: string;
}

async function createIngestService(config: IngestConfig): Promise<{
  redis: Redis;
  queue: Queue<KBIngestionJob>;
  worker: Worker<KBIngestionJob>;
  stopHeartbeat: () => void;
}> {
  // Connect to Redis for BullMQ
  // BullMQ requires maxRetriesPerRequest: null for blocking commands
  const redis = new Redis(config.redisUri, { maxRetriesPerRequest: null });
  redisConnection = redis; // Store for health check
  console.warn("[cingest] Connected to Redis");

  // Create queue reference for metrics
  const ingestQueue: Queue<KBIngestionJob> | null = null;

  // Initialize metrics server with health check
  const { registry } = createMetricsServer({
    serviceName: "cingest",
    port: config.metricsPort,
    healthCheck: async () => {
      const details: Record<string, unknown> = {};
      let healthy = true;

      // Check cserv connection
      if (checkCservConnection) {
        if (checkCservConnection()) {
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

      // Get queue depth if queue is available
      if (ingestQueue) {
        try {
          const counts = await ingestQueue.getJobCounts();
          details.queueDepth = (counts.waiting ?? 0) + (counts.active ?? 0);
        } catch {
          details.queueDepth = "unavailable";
        }
      }

      // Check BullMQ worker status
      if (ingestWorker) {
        if (ingestWorker.isRunning()) {
          details.worker = "running";
        } else if (ingestWorker.isPaused()) {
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

  // Initialize metrics
  const queueDepth = new Gauge({
    name: "cingest_queue_depth",
    help: "BullMQ queue size",
    registers: [registry],
  });

  const jobsProcessedTotal = new Counter({
    name: "cingest_jobs_processed_total",
    help: "Total jobs processed",
    registers: [registry],
  });

  const jobsFailedTotal = new Counter({
    name: "cingest_jobs_failed_total",
    help: "Total jobs failed",
    registers: [registry],
  });

  // Connect to cserv
  const { socket, stopHeartbeat, isConnected } = await createServiceClient({
    cservHost: config.cservHost,
    cservPort: config.cservPort,
    serviceName: "cingest",
    serviceVersion: "0.0.1",
    functions,
  });
  checkCservConnection = isConnected; // Store for health check

  // Create DataClient for RPC calls to cdata
  const dataClient = new DataClient(socket);

  // Create KB ingestion queue and worker
  const queue = createKBIngestionQueue(redis);
  ingestQueue = queue; // Store for health check metrics
  const worker = createKBIngestionWorker(redis, dataClient, config);
  ingestWorker = worker; // Store for health check
  console.warn("[cingest] KB ingestion queue and worker initialized");

  // Track worker events for metrics
  worker.on("completed", () => {
    jobsProcessedTotal.inc();
  });

  worker.on("failed", () => {
    jobsFailedTotal.inc();
  });

  // Update queue depth periodically
  setInterval(async () => {
    try {
      const counts = await queue.getJobCounts();
      queueDepth.set((counts.waiting ?? 0) + (counts.active ?? 0));
    } catch {
      // Ignore errors
    }
  }, 5000);

  const handlerOptions = { serviceName: "cingest" };

  // Register handler for adding jobs to the queue
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<IngestAddJobParams, any>(
    socket,
    "ingest.queue.add",
    async (params) => {
      if (!params.documentId) {
        throw new Error("Document ID is required");
      }
      if (!params.userId) {
        throw new Error("User ID is required");
      }

      // Add job to the ingestion queue
      const job = await queue.add("ingest", {
        documentId: params.documentId,
        userId: params.userId,
      });

      console.warn(
        `[cingest] Added ingestion job ${job.id} for document ${params.documentId}`
      );

      return {
        jobId: job.id,
        documentId: params.documentId,
        status: "queued",
      };
    },
    handlerOptions
  );

  console.warn("[cingest] Service ready and listening for requests");

  return { redis, queue, worker, stopHeartbeat };
}

// Main entry point
const config = getConfigFromEnv();

createIngestService(config).catch((error) => {
  console.error("[cingest] Failed to start:", error);
  process.exit(1);
});
