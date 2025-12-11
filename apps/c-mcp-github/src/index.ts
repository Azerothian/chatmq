import type { FunctionRegistration, UserContext } from "@chatmq/shared";
import {
  createServiceClient,
  getCservConfigFromEnv,
  formatError,
  createMetricsServer,
  Counter,
  Gauge,
} from "@chatmq/shared";
import type { AGClientSocket } from "socketcluster-client";

import { GitHubClient } from "./github/client.js";

// GitHub client reference for health check
let githubClientRef: GitHubClient | null = null;
// Socket reference for health check
let socketRef: AGClientSocket | null = null;
import type {
  GetIssueParams,
  CreateIssueParams,
  UpdateIssueParams,
  AddLabelsParams,
  RemoveLabelsParams,
  ListCommentsParams,
  AddCommentParams,
} from "./github/types.js";
import { createCommentsHandler } from "./handlers/comments.js";
import {
  createIssuesHandler,
  type ListIssuesParams,
} from "./handlers/issues.js";
import { createLabelsHandler } from "./handlers/labels.js";

interface GitHubConfig {
  cservHost: string;
  cservPort: number;
  githubToken: string;
  repositories: string[];
  metricsPort: number;
}

// Function definitions to register on cserv
const functions: FunctionRegistration[] = [
  {
    name: "github.issues.list",
    tags: ["mcp", "github"],
    permissions: ["authenticated"],
    description: "List issues for a repository",
  },
  {
    name: "github.issues.get",
    tags: ["mcp", "github"],
    permissions: ["authenticated"],
    description: "Get a single issue by number",
  },
  {
    name: "github.issues.create",
    tags: ["mcp", "github"],
    permissions: ["mcp.github.write"],
    description: "Create a new issue",
  },
  {
    name: "github.issues.update",
    tags: ["mcp", "github"],
    permissions: ["mcp.github.write"],
    description: "Update an existing issue",
  },
  {
    name: "github.comments.list",
    tags: ["mcp", "github"],
    permissions: ["authenticated"],
    description: "List comments on an issue",
  },
  {
    name: "github.comments.add",
    tags: ["mcp", "github"],
    permissions: ["mcp.github.write"],
    description: "Add a comment to an issue",
  },
  {
    name: "github.labels.add",
    tags: ["mcp", "github"],
    permissions: ["mcp.github.admin"],
    description: "Add labels to an issue",
  },
  {
    name: "github.labels.remove",
    tags: ["mcp", "github"],
    permissions: ["mcp.github.admin"],
    description: "Remove labels from an issue",
  },
];

/**
 * Create and initialize the GitHub MCP client
 */
export async function createClient(config: GitHubConfig): Promise<{
  socket: AGClientSocket;
  githubClient: GitHubClient;
  stopHeartbeat: () => void;
}> {
  // Initialize metrics server with health check
  const { registry } = createMetricsServer({
    serviceName: "c-mcp-github",
    port: config.metricsPort,
    healthCheck: async () => {
      const details: Record<string, unknown> = {};
      let healthy = true;

      // Check GitHub API connectivity
      if (githubClientRef) {
        try {
          const rateLimit = await githubClientRef.getRateLimit();
          details.github = "connected";
          details.rateLimitRemaining = rateLimit.remaining;
          details.rateLimitReset = new Date(rateLimit.reset * 1000).toISOString();
        } catch {
          details.github = "disconnected";
          healthy = false;
        }
      } else {
        details.github = "not_initialized";
        healthy = false;
      }

      // Check cserv connectivity
      if (socketRef) {
        const state = (socketRef as unknown as { state: string }).state;
        details.cserv = state === "open" ? "connected" : "disconnected";
        if (state !== "open") {
          healthy = false;
        }
      } else {
        details.cserv = "not_initialized";
        healthy = false;
      }

      return { healthy, details };
    },
  });

  // Initialize metrics
  const githubRequestsTotal = new Counter({
    name: "mcp_github_requests_total",
    help: "Total GitHub API requests",
    labelNames: ["operation"],
    registers: [registry],
  });

  const githubErrorsTotal = new Counter({
    name: "mcp_github_errors_total",
    help: "Total GitHub API errors",
    labelNames: ["operation"],
    registers: [registry],
  });

  const githubRateLimitRemaining = new Gauge({
    name: "mcp_github_rate_limit_remaining",
    help: "GitHub API rate limit remaining",
    registers: [registry],
  });

  // Initialize GitHub client
  const githubClient = new GitHubClient(
    config.githubToken,
    config.repositories
  );
  githubClientRef = githubClient; // Store for health check

  console.warn(
    "[c-mcp-github] GitHub client initialized for repos:",
    config.repositories
  );

  // Update rate limit metric periodically
  setInterval(async () => {
    try {
      const rateLimit = await githubClient.getRateLimit();
      githubRateLimitRemaining.set(rateLimit.remaining);
    } catch {
      // Ignore errors
    }
  }, 60000); // Every minute

  // Connect to cserv using shared client utility
  const { socket, stopHeartbeat } = await createServiceClient({
    cservHost: config.cservHost,
    cservPort: config.cservPort,
    serviceName: "c-mcp-github",
    serviceVersion: "0.0.1",
    functions,
  });
  socketRef = socket; // Store for health check

  // Register RPC handlers
  setupRPCHandlers(socket, githubClient);

  return { socket, githubClient, stopHeartbeat };
}

/**
 * Set up RPC handlers for all GitHub functions
 */
function setupRPCHandlers(
  socket: AGClientSocket,
  githubClient: GitHubClient
): void {
  // Create handlers
  const issuesHandler = createIssuesHandler(githubClient);
  const commentsHandler = createCommentsHandler(githubClient);
  const labelsHandler = createLabelsHandler(githubClient);

  // List issues
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver(
      "github.issues.list"
    )) {
      try {
        const params = request.data as ListIssuesParams & {
          context: UserContext;
        };
        console.warn(
          `[c-mcp-github] Listing issues for ${params.owner}/${params.repo}`
        );

        const result = await issuesHandler.list(params, params.context);
        request.end({ data: result });
      } catch (error) {
        console.error(
          "[c-mcp-github] Error handling github.issues.list:",
          error
        );
        request.error(formatError(error, "GITHUB_ERROR"));
      }
    }
  })();

  // Get issue
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver("github.issues.get")) {
      try {
        const params = request.data as GetIssueParams & {
          context: UserContext;
        };
        console.warn(
          `[c-mcp-github] Getting issue #${params.issue_number} from ${params.owner}/${params.repo}`
        );

        const result = await issuesHandler.get(params, params.context);
        request.end({ data: result });
      } catch (error) {
        console.error(
          "[c-mcp-github] Error handling github.issues.get:",
          error
        );
        request.error(formatError(error, "GITHUB_ERROR"));
      }
    }
  })();

  // Create issue
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver(
      "github.issues.create"
    )) {
      try {
        const params = request.data as CreateIssueParams & {
          context: UserContext;
        };
        console.warn(
          `[c-mcp-github] Creating issue in ${params.owner}/${params.repo}: ${params.title}`
        );

        const result = await issuesHandler.create(params, params.context);
        request.end({ data: result });
      } catch (error) {
        console.error(
          "[c-mcp-github] Error handling github.issues.create:",
          error
        );
        request.error(formatError(error, "GITHUB_ERROR"));
      }
    }
  })();

  // Update issue
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver(
      "github.issues.update"
    )) {
      try {
        const params = request.data as UpdateIssueParams & {
          context: UserContext;
        };
        console.warn(
          `[c-mcp-github] Updating issue #${params.issue_number} in ${params.owner}/${params.repo}`
        );

        const result = await issuesHandler.update(params, params.context);
        request.end({ data: result });
      } catch (error) {
        console.error(
          "[c-mcp-github] Error handling github.issues.update:",
          error
        );
        request.error(formatError(error, "GITHUB_ERROR"));
      }
    }
  })();

  // List comments
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver(
      "github.comments.list"
    )) {
      try {
        const params = request.data as ListCommentsParams & {
          context: UserContext;
        };
        console.warn(
          `[c-mcp-github] Listing comments for issue #${params.issue_number} in ${params.owner}/${params.repo}`
        );

        const result = await commentsHandler.list(params, params.context);
        request.end({ data: result });
      } catch (error) {
        console.error(
          "[c-mcp-github] Error handling github.comments.list:",
          error
        );
        request.error(formatError(error, "GITHUB_ERROR"));
      }
    }
  })();

  // Add comment
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver(
      "github.comments.add"
    )) {
      try {
        const params = request.data as AddCommentParams & {
          context: UserContext;
        };
        console.warn(
          `[c-mcp-github] Adding comment to issue #${params.issue_number} in ${params.owner}/${params.repo}`
        );

        const result = await commentsHandler.add(params, params.context);
        request.end({ data: result });
      } catch (error) {
        console.error(
          "[c-mcp-github] Error handling github.comments.add:",
          error
        );
        request.error(formatError(error, "GITHUB_ERROR"));
      }
    }
  })();

  // Add labels
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver("github.labels.add")) {
      try {
        const params = request.data as AddLabelsParams & {
          context: UserContext;
        };
        console.warn(
          `[c-mcp-github] Adding labels to issue #${params.issue_number} in ${params.owner}/${params.repo}`
        );

        const result = await labelsHandler.add(params, params.context);
        request.end(result);
      } catch (error) {
        console.error(
          "[c-mcp-github] Error handling github.labels.add:",
          error
        );
        request.error(formatError(error, "GITHUB_ERROR"));
      }
    }
  })();

  // Remove labels
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver(
      "github.labels.remove"
    )) {
      try {
        const params = request.data as RemoveLabelsParams & {
          context: UserContext;
        };
        console.warn(
          `[c-mcp-github] Removing labels from issue #${params.issue_number} in ${params.owner}/${params.repo}`
        );

        const result = await labelsHandler.remove(params, params.context);
        request.end(result);
      } catch (error) {
        console.error(
          "[c-mcp-github] Error handling github.labels.remove:",
          error
        );
        request.error(formatError(error, "GITHUB_ERROR"));
      }
    }
  })();
}

// Main entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  const config: GitHubConfig = {
    ...getCservConfigFromEnv(),
    githubToken: process.env.GITHUB_TOKEN || "",
    repositories: (process.env.GITHUB_REPOS || "").split(",").filter(Boolean),
    metricsPort: parseInt(process.env.METRICS_PORT || "9095", 10),
  };

  if (!config.githubToken) {
    console.error(
      "[c-mcp-github] GITHUB_TOKEN environment variable is required"
    );
    process.exit(1);
  }

  if (config.repositories.length === 0) {
    console.error(
      "[c-mcp-github] GITHUB_REPOS environment variable is required (comma-separated list)"
    );
    process.exit(1);
  }

  createClient(config).catch((error) => {
    console.error("[c-mcp-github] Failed to start:", error);
    process.exit(1);
  });
}
