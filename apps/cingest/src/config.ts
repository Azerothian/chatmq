export interface IngestConfig {
  cservHost: string;
  cservPort: number;
  redisUri: string;
  embeddingBatchSize: number;
  workerConcurrency: number;
  doclingUrl: string;
  metricsPort: number;
}

export function getConfigFromEnv(): IngestConfig {
  return {
    cservHost: process.env.CSERV_HOST || "localhost",
    cservPort: parseInt(process.env.CSERV_PORT || "8000", 10),
    redisUri: process.env.REDIS_URI || "redis://localhost:6379",
    embeddingBatchSize: parseInt(process.env.EMBEDDING_BATCH_SIZE || "10", 10),
    workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY || "2", 10),
    doclingUrl: process.env.DOCLING_URL || "http://localhost:5001",
    metricsPort: parseInt(process.env.METRICS_PORT || "9093", 10),
  };
}
