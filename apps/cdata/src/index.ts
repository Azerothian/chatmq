import type { FunctionRegistration } from "@chatmq/shared";
import {
  createServiceClient,
  getCservConfigFromEnv,
  registerHandler,
  createMetricsServer,
  Counter,
} from "@chatmq/shared";
import { MongoClient } from "mongodb";
import { Pool } from "pg";

import { getCollections } from "./db/collections.js";
import { ensureIndexes } from "./db/indexes.js";
import { getDatabase } from "./db/mongodb.js";
import { getPostgresPool } from "./db/postgres.js";
import {
  createConversation,
  getConversation,
  listConversations,
  updateConversation,
  archiveConversation,
} from "./handlers/conversations.js";
import {
  createMessage,
  getMessage,
  listMessages,
} from "./handlers/messages.js";
import { getUser, updateUser } from "./handlers/users.js";
import {
  ingestDocument,
  getDocument,
  listDocuments,
  deleteDocument,
  getDocumentStatus,
  getDocumentForProcessing,
  updateDocumentStatusInternal,
  createChunkBatch,
} from "./handlers/knowledge-base.js";
import {
  hybridSearch,
  pureVectorSearch,
  pureTextSearch,
} from "./handlers/search.js";

interface DataConfig {
  cservHost: string;
  cservPort: number;
  mongoUri: string;
  postgresUri: string;
  metricsPort: number;
}

// Metrics (will be initialized in createClient)
let _dbOperationsTotal: Counter;
let _dbErrorsTotal: Counter;

// DB connections for health check
let mongoConnection: MongoClient | null = null;
let postgresPool: Pool | null = null;
// cserv connection checker for health check
let checkCservConnection: (() => boolean) | null = null;

// Function definitions to register on cserv
const functions: FunctionRegistration[] = [
  {
    name: "data.conversation.create",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.conversation.get",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.conversation.list",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.conversation.update",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.conversation.archive",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.message.create",
    tags: ["data", "message"],
    permissions: ["authenticated"],
  },
  {
    name: "data.message.list",
    tags: ["data", "message"],
    permissions: ["authenticated"],
  },
  {
    name: "data.message.get",
    tags: ["data", "message"],
    permissions: ["authenticated"],
  },
  {
    name: "data.user.get",
    tags: ["data", "user"],
    permissions: ["authenticated"],
  },
  {
    name: "data.user.update",
    tags: ["data", "user"],
    permissions: ["authenticated"],
  },
  // Knowledge Base functions
  {
    name: "data.kb.document.ingest",
    tags: ["data", "kb", "document"],
    permissions: ["authenticated"],
    description: "Ingest a new document into the knowledge base",
  },
  {
    name: "data.kb.document.get",
    tags: ["data", "kb", "document"],
    permissions: ["authenticated"],
    description: "Get a document by ID",
  },
  {
    name: "data.kb.document.list",
    tags: ["data", "kb", "document"],
    permissions: ["authenticated"],
    description: "List documents for the current user",
  },
  {
    name: "data.kb.document.delete",
    tags: ["data", "kb", "document"],
    permissions: ["authenticated"],
    description: "Delete a document and all its chunks",
  },
  {
    name: "data.kb.document.status",
    tags: ["data", "kb", "document"],
    permissions: ["authenticated"],
    description: "Get processing status of a document",
  },
  // Knowledge Base Search functions
  {
    name: "data.kb.search",
    tags: ["data", "kb", "search"],
    permissions: ["authenticated"],
    description: "Hybrid search (vector + text) with RRF",
  },
  {
    name: "data.kb.search.vector",
    tags: ["data", "kb", "search"],
    permissions: ["authenticated"],
    description: "Pure vector similarity search",
  },
  {
    name: "data.kb.search.text",
    tags: ["data", "kb", "search"],
    permissions: ["authenticated"],
    description: "Pure text/keyword search",
  },
  // Internal KB functions (called by cingest service)
  {
    name: "data.kb.internal.document.get",
    tags: ["data", "kb", "internal"],
    permissions: ["service"],
    description: "Get document with raw content for processing (internal)",
  },
  {
    name: "data.kb.internal.document.updateStatus",
    tags: ["data", "kb", "internal"],
    permissions: ["service"],
    description: "Update document status during processing (internal)",
  },
  {
    name: "data.kb.internal.chunk.createBatch",
    tags: ["data", "kb", "internal"],
    permissions: ["service"],
    description: "Create multiple chunks with embeddings in batch (internal)",
  },
];

async function createClient(config: DataConfig): Promise<{
  mongo: MongoClient;
  postgres: Pool;
  stopHeartbeat: () => void;
}> {
  // Initialize metrics server with health check
  const { registry } = createMetricsServer({
    serviceName: "cdata",
    port: config.metricsPort,
    healthCheck: async () => {
      const details: Record<string, string> = {};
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

      // Check MongoDB connection
      if (mongoConnection) {
        try {
          await mongoConnection.db().admin().ping();
          details.mongodb = "connected";
        } catch {
          details.mongodb = "disconnected";
          healthy = false;
        }
      } else {
        details.mongodb = "not_initialized";
        healthy = false;
      }

      // Check Postgres connection
      if (postgresPool) {
        try {
          await postgresPool.query("SELECT 1");
          details.postgres = "connected";
        } catch {
          details.postgres = "disconnected";
          healthy = false;
        }
      } else {
        details.postgres = "not_initialized";
        healthy = false;
      }

      return { healthy, details };
    },
  });

  // Initialize metrics
  dbOperationsTotal = new Counter({
    name: "cdata_db_operations_total",
    help: "Total database operations",
    labelNames: ["operation", "collection"],
    registers: [registry],
  });

  dbErrorsTotal = new Counter({
    name: "cdata_db_errors_total",
    help: "Total database errors",
    labelNames: ["operation", "collection"],
    registers: [registry],
  });

  // Connect to MongoDB
  const mongo = new MongoClient(config.mongoUri);
  await mongo.connect();
  mongoConnection = mongo; // Store for health check
  console.warn("[cdata] Connected to MongoDB");

  // Connect to Postgres
  const postgres = new Pool({ connectionString: config.postgresUri });
  postgresPool = postgres; // Store for health check
  await getPostgresPool(postgres); // Setup tables and test connection
  console.warn("[cdata] Connected to Postgres");

  // Connect to cserv using shared client utility
  const { socket, stopHeartbeat, isConnected } = await createServiceClient({
    cservHost: config.cservHost,
    cservPort: config.cservPort,
    serviceName: "cdata",
    serviceVersion: "0.0.1",
    functions,
  });
  checkCservConnection = isConnected; // Store for health check

  // Get database and collections
  const db = await getDatabase(mongo);
  const collections = getCollections(db);

  // Ensure MongoDB indexes
  await ensureIndexes(db);

  const handlerOptions = { serviceName: "cdata" };

  // Register handlers for conversation operations using shared handler utility
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.create",
    (params, context) =>
      createConversation(params, context, collections.conversations),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.get",
    (params, context) =>
      getConversation(params, context, collections.conversations),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.list",
    (params, context) =>
      listConversations(params, context, collections.conversations),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.update",
    (params, context) =>
      updateConversation(params, context, collections.conversations),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.archive",
    (params, context) =>
      archiveConversation(params, context, collections.conversations),
    handlerOptions
  );

  // Register handlers for message operations
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.message.create",
    (params, context) =>
      createMessage(
        params,
        context,
        collections.messages,
        collections.conversations
      ),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.message.get",
    (params, context) =>
      getMessage(
        params,
        context,
        collections.messages,
        collections.conversations
      ),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.message.list",
    (params, context) =>
      listMessages(
        params,
        context,
        collections.messages,
        collections.conversations
      ),
    handlerOptions
  );

  // Register handlers for user operations
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.user.get",
    (params, context) => getUser(params, context, postgres),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.user.update",
    (params, context) => updateUser(params, context, postgres),
    handlerOptions
  );

  // Register handlers for Knowledge Base operations
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.document.ingest",
    async (params, context) => {
      // Create document record
      const result = await ingestDocument(params, context, collections.kbDocuments);

      // Add job to cingest queue via cserv RPC proxy
      // Use "rpc" procedure with method name to route through cserv's RPC proxy
      const queueResponse = await socket.invoke("rpc", {
        method: "ingest.queue.add",
        params: {
          documentId: result.documentId,
          userId: context.userId,
        },
      });

      // Check for RPC errors
      if (queueResponse && typeof queueResponse === "object" && "success" in queueResponse) {
        const rpcResp = queueResponse as { success: boolean; error?: { message: string } };
        if (!rpcResp.success) {
          console.error("[cdata] Failed to queue ingestion job:", rpcResp.error?.message);
          // Don't throw - document was created, just log the queue failure
        }
      }

      return result;
    },
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.document.get",
    (params, context) => getDocument(params, context, collections.kbDocuments),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.document.list",
    (params, context) => listDocuments(params, context, collections.kbDocuments),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.document.delete",
    (params, context) =>
      deleteDocument(params, context, collections.kbDocuments, collections.kbChunks),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.document.status",
    (params, context) => getDocumentStatus(params, context, collections.kbDocuments),
    handlerOptions
  );

  // Register handlers for KB search operations
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.search",
    (params, context) =>
      hybridSearch(
        params,
        context,
        socket,
        collections.kbDocuments,
        collections.kbChunks
      ),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.search.vector",
    (params, context) =>
      pureVectorSearch(
        params,
        context,
        socket,
        collections.kbDocuments,
        collections.kbChunks
      ),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.search.text",
    (params, context) =>
      pureTextSearch(params, context, collections.kbDocuments, collections.kbChunks),
    handlerOptions
  );

  // Register internal handlers for cingest service
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.internal.document.get",
    (params) => getDocumentForProcessing(params, collections.kbDocuments),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.internal.document.updateStatus",
    (params) => updateDocumentStatusInternal(params, collections.kbDocuments),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.kb.internal.chunk.createBatch",
    (params) => createChunkBatch(params, collections.kbChunks),
    handlerOptions
  );

  console.warn("[cdata] Service ready and listening for requests");

  return { mongo, postgres, stopHeartbeat };
}

// Main entry point
const config: DataConfig = {
  ...getCservConfigFromEnv(),
  mongoUri: process.env.MONGODB_URI || "mongodb://localhost:27017/chatmq",
  postgresUri: process.env.POSTGRES_URI || "postgresql://localhost:5432/chatmq",
  metricsPort: parseInt(process.env.METRICS_PORT || "9092", 10),
};

createClient(config).catch((error) => {
  console.error("[cdata] Failed to start:", error);
  process.exit(1);
});
