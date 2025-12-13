import http from "node:http";

import { Registry, collectDefaultMetrics } from "prom-client";
export type { Counter, Gauge, Histogram } from "prom-client";

export interface HealthCheckResult {
  healthy: boolean;
  details?: Record<string, unknown>;
}

export interface MetricsServerOptions {
  serviceName: string;
  port: number;
  healthCheck?: () => Promise<HealthCheckResult>;
}

export interface HealthResponse {
  status: "healthy" | "unhealthy";
  service: string;
  uptime: number;
  timestamp: string;
  details?: Record<string, unknown>;
}

export interface MetricsServer {
  registry: Registry;
  server: http.Server;
  close: () => Promise<void>;
}

const startTime = Date.now();

export function createMetricsServer(options: MetricsServerOptions): MetricsServer {
  const { serviceName, port, healthCheck } = options;

  // Create Prometheus registry
  const registry = new Registry();
  registry.setDefaultLabels({ service: serviceName });
  collectDefaultMetrics({ register: registry });

  // Default health check (always healthy)
  const defaultHealthCheck = async (): Promise<HealthCheckResult> => ({
    healthy: true,
  });

  const checkHealth = healthCheck ?? defaultHealthCheck;

  // Create HTTP server with SO_REUSEADDR to avoid EADDRINUSE from TIME_WAIT sockets
  const server = http.createServer(async (req, res) => {
    const url = req.url || "";

    if (url === "/metrics") {
      try {
        res.setHeader("Content-Type", registry.contentType);
        res.end(await registry.metrics());
      } catch (error) {
        console.error(`[${serviceName}] Error generating metrics:`, error);
        res.statusCode = 500;
        res.end("Internal Server Error");
      }
    } else if (url === "/health") {
      try {
        const result = await checkHealth();
        const response: HealthResponse = {
          status: result.healthy ? "healthy" : "unhealthy",
          service: serviceName,
          uptime: Math.floor((Date.now() - startTime) / 1000),
          timestamp: new Date().toISOString(),
          ...(result.details && { details: result.details }),
        };

        res.setHeader("Content-Type", "application/json");
        res.statusCode = result.healthy ? 200 : 503;
        res.end(JSON.stringify(response, null, 2));
      } catch (error) {
        console.error(`[${serviceName}] Error checking health:`, error);
        const response: HealthResponse = {
          status: "unhealthy",
          service: serviceName,
          uptime: Math.floor((Date.now() - startTime) / 1000),
          timestamp: new Date().toISOString(),
          details: {
            error: error instanceof Error ? error.message : "Unknown error",
          },
        };

        res.setHeader("Content-Type", "application/json");
        res.statusCode = 503;
        res.end(JSON.stringify(response, null, 2));
      }
    } else {
      res.statusCode = 404;
      res.end("Not Found");
    }
  });

  server.listen(port, () => {
    console.warn(`[${serviceName}] Metrics/health server listening on port ${port}`);
  });

  const close = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  };

  return { registry, server, close };
}

// Re-export metric types for convenience
export { Counter, Gauge, Histogram, Registry } from "prom-client";
