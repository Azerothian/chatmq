#!/usr/bin/env tsx
/**
 * Test client to verify RPC communication with cserv and services
 *
 * Usage:
 *   pnpm tsx scripts/test-rpc-client.ts
 *   pnpm tsx scripts/test-rpc-client.ts --with-auth
 */

import socketClusterClient from "socketcluster-client";

const CSERV_HOST = process.env.CSERV_HOST || "localhost";
const CSERV_PORT = parseInt(process.env.CSERV_PORT || "8000", 10);

// Keycloak test config
const KEYCLOAK_URL = process.env.KEYCLOAK_URL || "http://localhost:8080";
const KEYCLOAK_REALM = process.env.KEYCLOAK_REALM || "chatmq-test";
const KEYCLOAK_CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID || "chatmq-web";
const KEYCLOAK_CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET || "test-client-secret";
const TEST_USERNAME = process.env.TEST_USERNAME || "testuser";
const TEST_PASSWORD = process.env.TEST_PASSWORD || "testpassword";

interface RPCRequest {
  method: string;
  params?: unknown;
  token?: string;
}

interface RPCResponse {
  result?: unknown;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Get access token from Keycloak using password grant
 */
async function getKeycloakToken(): Promise<string> {
  const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;

  const params = new URLSearchParams({
    grant_type: "password",
    client_id: KEYCLOAK_CLIENT_ID,
    client_secret: KEYCLOAK_CLIENT_SECRET,
    username: TEST_USERNAME,
    password: TEST_PASSWORD,
  });

  console.log(`\n[AUTH] Getting token from ${tokenUrl}...`);

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Failed to get token: ${response.status} ${text}`);
  }

  const data = await response.json();
  console.log("[AUTH] Got access token (first 50 chars):", data.access_token.substring(0, 50) + "...");
  return data.access_token;
}

async function main() {
  const withAuth = process.argv.includes("--with-auth");

  console.log("=".repeat(60));
  console.log("RPC Test Client" + (withAuth ? " (with authentication)" : " (anonymous)"));
  console.log("=".repeat(60));

  // Get auth token if requested
  let authToken: string | undefined;
  if (withAuth) {
    try {
      authToken = await getKeycloakToken();
    } catch (error) {
      console.error("[AUTH] Failed to get token:", error);
      console.log("[AUTH] Continuing without authentication...");
    }
  }

  console.log(`\nConnecting to cserv at ${CSERV_HOST}:${CSERV_PORT}...`);

  // Create socket connection
  const socket = socketClusterClient.create({
    hostname: CSERV_HOST,
    port: CSERV_PORT,
  });

  // Wait for connection
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("Connection timeout"));
      }, 10000);

      (async () => {
        for await (const event of socket.listener("connect")) {
          clearTimeout(timeout);
          console.log("\n[OK] Connected to cserv:", event.id);
          resolve();
          break;
        }
      })();

      (async () => {
        for await (const event of socket.listener("error")) {
          clearTimeout(timeout);
          reject(event.error);
          break;
        }
      })();
    });
  } catch (error) {
    console.error("[FAIL] Failed to connect:", error);
    process.exit(1);
  }

  // Helper function to make RPC calls
  async function rpc(method: string, params?: unknown): Promise<unknown> {
    const request: RPCRequest = { method, params };

    // Include auth token if available
    if (authToken) {
      request.token = authToken;
    }

    console.log(`\n[RPC] ${method}` + (authToken ? " (with token)" : ""));
    console.log("  Request:", JSON.stringify(params, null, 2));

    try {
      const response = await socket.invoke("rpc", request) as RPCResponse;

      if (response.error) {
        console.log("  [ERROR]:", response.error);
        return response;
      }

      console.log("  [OK] Response:", JSON.stringify(response, null, 2).substring(0, 500));
      return response;
    } catch (error) {
      console.log("  [FAIL]:", error);
      throw error;
    }
  }

  console.log("\n" + "=".repeat(60));
  console.log("Testing cdata RPC methods");
  console.log("=".repeat(60));

  // Test 1: List conversations (should work even if empty)
  try {
    await rpc("data.conversation.list", { status: "active" });
  } catch (e) {
    console.log("  ^ This is expected if no user context is provided");
  }

  // Test 2: Create a conversation
  try {
    const createResult = await rpc("data.conversation.create", {
      title: "Test Conversation",
      userId: "test-user-123"
    });
    console.log("  Created conversation:", createResult);
  } catch (e) {
    console.log("  ^ Create failed (may need auth)");
  }

  console.log("\n" + "=".repeat(60));
  console.log("Testing cllm RPC methods");
  console.log("=".repeat(60));

  // Test 3: List models
  try {
    await rpc("models.list", {});
  } catch (e) {
    console.log("  ^ models.list failed");
  }

  // Test 4: Chat completion (will likely fail without proper API key)
  try {
    await rpc("chat.completions", {
      messages: [{ role: "user", content: "Hello, say hi back!" }],
      model: "mistralai/Ministral-3-14B-Reasoning-2512", // Use the available model
      requestId: `test-${Date.now()}`,
      context: { userId: "test-user" }
    });
  } catch (e) {
    console.log("  ^ chat.completions failed (expected if no valid API key)");
  }

  console.log("\n" + "=".repeat(60));
  console.log("Testing cserv internal methods");
  console.log("=".repeat(60));

  // Test 5: Heartbeat
  try {
    const heartbeatResult = await socket.invoke("heartbeat", {});
    console.log("\n[RPC] heartbeat");
    console.log("  [OK] Response:", heartbeatResult);
  } catch (e) {
    console.log("\n[RPC] heartbeat");
    console.log("  [FAIL]:", e);
  }

  // Test 6: List registered functions (if available)
  try {
    const listResult = await socket.invoke("list-functions", {});
    console.log("\n[RPC] list-functions");
    console.log("  [OK] Registered functions:", JSON.stringify(listResult, null, 2));
  } catch (e) {
    console.log("\n[RPC] list-functions");
    console.log("  [FAIL]:", e);
  }

  console.log("\n" + "=".repeat(60));
  console.log("Testing raw RPC with different formats");
  console.log("=".repeat(60));

  // Test different RPC formats to understand what works
  console.log("\n[TEST] Raw invoke on 'rpc' with method in params");
  try {
    const result = await socket.invoke("rpc", {
      method: "data.conversation.list",
      params: { status: "active" }
    });
    console.log("  [OK]:", JSON.stringify(result, null, 2).substring(0, 300));
  } catch (e) {
    console.log("  [FAIL]:", e);
  }

  console.log("\n[TEST] Direct invoke on method name");
  try {
    const result = await socket.invoke("data.conversation.list", { status: "active" });
    console.log("  [OK]:", JSON.stringify(result, null, 2).substring(0, 300));
  } catch (e) {
    console.log("  [FAIL]:", e);
  }

  // Disconnect
  console.log("\n" + "=".repeat(60));
  console.log("Test complete");
  console.log("=".repeat(60));

  socket.disconnect();
  process.exit(0);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
