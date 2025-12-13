/**
 * Mock OpenAI-compatible API server for e2e tests
 * Provides minimal implementations for:
 * - POST /v1/embeddings
 * - POST /v1/chat/completions
 * - GET /v1/models
 */

import http from "node:http";

const PORT = process.env.PORT || 11434;

// Generate deterministic mock embeddings based on input text
function generateMockEmbedding(text, dimensions = 1536) {
  const embedding = new Array(dimensions);
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % 2147483647;
  }

  for (let i = 0; i < dimensions; i++) {
    hash = (hash * 1103515245 + 12345) % 2147483647;
    embedding[i] = (hash / 2147483647) * 2 - 1; // Normalize to [-1, 1]
  }

  return embedding;
}

// Count approximate tokens (simple word-based estimate)
function countTokens(text) {
  return Math.ceil(text.length / 4);
}

const server = http.createServer(async (req, res) => {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  // Health check
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok" }));
    return;
  }

  // Parse request body
  let body = "";
  for await (const chunk of req) {
    body += chunk;
  }

  try {
    const path = req.url?.split("?")[0];

    // GET /v1/models
    if (req.method === "GET" && path === "/v1/models") {
      const response = {
        object: "list",
        data: [
          {
            id: "gpt-4",
            object: "model",
            created: Date.now(),
            owned_by: "mock",
          },
          {
            id: "text-embedding-3-small",
            object: "model",
            created: Date.now(),
            owned_by: "mock",
          },
        ],
      };

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(response));
      return;
    }

    // POST /v1/embeddings
    if (req.method === "POST" && path === "/v1/embeddings") {
      const request = JSON.parse(body);
      const inputs = Array.isArray(request.input) ? request.input : [request.input];
      const dimensions = request.dimensions || 1536;

      let totalTokens = 0;
      const data = inputs.map((text, index) => {
        const tokens = countTokens(text);
        totalTokens += tokens;
        return {
          object: "embedding",
          embedding: generateMockEmbedding(text, dimensions),
          index,
        };
      });

      const response = {
        object: "list",
        data,
        model: request.model || "text-embedding-3-small",
        usage: {
          prompt_tokens: totalTokens,
          total_tokens: totalTokens,
        },
      };

      console.log(`[mock-openai] Generated ${inputs.length} embeddings (${dimensions} dimensions)`);

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(response));
      return;
    }

    // POST /v1/chat/completions
    if (req.method === "POST" && path === "/v1/chat/completions") {
      const request = JSON.parse(body);
      const lastMessage = request.messages[request.messages.length - 1];

      // Simple mock response
      const assistantContent = `Mock response to: "${lastMessage?.content?.substring(0, 50) || "unknown"}"...`;

      const response = {
        id: `chatcmpl-mock-${Date.now()}`,
        object: "chat.completion",
        created: Math.floor(Date.now() / 1000),
        model: request.model || "gpt-4",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: assistantContent,
            },
            finish_reason: "stop",
          },
        ],
        usage: {
          prompt_tokens: countTokens(JSON.stringify(request.messages)),
          completion_tokens: countTokens(assistantContent),
          total_tokens: countTokens(JSON.stringify(request.messages)) + countTokens(assistantContent),
        },
      };

      console.log(`[mock-openai] Generated chat completion`);

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(response));
      return;
    }

    // 404 for unknown routes
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: "Not found", type: "not_found_error" } }));

  } catch (error) {
    console.error("[mock-openai] Error:", error);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      error: {
        message: error.message || "Internal server error",
        type: "internal_error"
      }
    }));
  }
});

server.listen(PORT, () => {
  console.log(`[mock-openai] Mock OpenAI server listening on port ${PORT}`);
});
