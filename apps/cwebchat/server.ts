import { createServer } from "node:http";
import { parse } from "node:url";

import type { AGClientSocket } from "socketcluster-client";
import socketClusterClient from "socketcluster-client";
import next from "next";
import { Server as SocketIOServer } from "socket.io";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "localhost";
const port = parseInt(process.env.PORT || "3000", 10);

// cserv connection config
const cservHost = process.env.CSERV_HOST || "localhost";
const cservPort = parseInt(process.env.CSERV_PORT || "8000", 10);

// Initialize Next.js
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// Store SocketCluster connection to cserv
let scSocket: AGClientSocket | null = null;

/**
 * Connect to cserv via SocketCluster
 */
async function connectToCserv(): Promise<AGClientSocket> {
  const socket = socketClusterClient.create({
    hostname: cservHost,
    port: cservPort,
  });

  // Wait for connection
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Connection to cserv timed out"));
    }, 10000);

    (async () => {
      for await (const event of socket.listener("connect")) {
        clearTimeout(timeout);
        console.log("[cwebchat] Connected to cserv:", event);
        resolve();
        break;
      }
    })();

    (async () => {
      for await (const event of socket.listener("error")) {
        clearTimeout(timeout);
        const errorEvent = event as { error?: Error };
        console.error("[cwebchat] cserv connection error:", errorEvent.error);
        reject(errorEvent.error);
        break;
      }
    })();
  });

  return socket;
}

/**
 * Start heartbeat to cserv
 */
function startHeartbeat(socket: AGClientSocket): NodeJS.Timeout {
  return setInterval(async () => {
    try {
      await socket.invoke("heartbeat", {});
    } catch (error) {
      console.error("[cwebchat] Heartbeat failed:", error);
    }
  }, 30000);
}

app.prepare().then(async () => {
  // Create HTTP server
  const httpServer = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);

      // Health endpoint for e2e tests - verifies cserv connection
      if (parsedUrl.pathname === "/api/health") {
        const isConnected = scSocket !== null && scSocket.state === "open";
        res.setHeader("Content-Type", "application/json");
        if (isConnected) {
          res.statusCode = 200;
          res.end(JSON.stringify({ status: "healthy", cserv: "connected" }));
        } else {
          res.statusCode = 503;
          res.end(JSON.stringify({ status: "unhealthy", cserv: "disconnected" }));
        }
        return;
      }

      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error("Error handling request:", err);
      res.statusCode = 500;
      res.end("Internal server error");
    }
  });

  // Create Socket.io server
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.NEXTAUTH_URL || "http://localhost:3000",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // Connect to cserv
  try {
    scSocket = await connectToCserv();
    startHeartbeat(scSocket);
    console.log("[cwebchat] Connected to cserv at", `${cservHost}:${cservPort}`);
  } catch (error) {
    console.error("[cwebchat] Failed to connect to cserv:", error);
    console.warn("[cwebchat] Will retry connection on first client request");
  }

  // Handle Socket.io connections from browser clients
  io.on("connection", async (socket) => {
    console.log("[cwebchat] Browser client connected:", socket.id);

    // Extract auth token from handshake
    const token = socket.handshake.auth?.token as string | undefined;
    console.log("[cwebchat] Auth token present:", !!token, token ? `(${token.substring(0, 20)}...)` : "(none)");

    // Ensure cserv connection
    if (!scSocket) {
      try {
        scSocket = await connectToCserv();
        startHeartbeat(scSocket);
      } catch (error) {
        console.error("[cwebchat] Failed to connect to cserv:", error);
        socket.emit("error", { message: "Backend service unavailable" });
        return;
      }
    }

    // Handle RPC requests - proxy to cserv
    socket.onAny(async (event: string, data: unknown, callback?: (response: unknown) => void) => {
      // Skip internal Socket.io events
      if (event.startsWith("$") || event === "disconnect" || event === "error") {
        return;
      }

      try {
        let rpcRequest: { method: string; params: unknown; token?: string };

        if (event === "rpc" && typeof data === "object" && data !== null && "method" in data) {
          // Frontend sends event="rpc" with data={method: "...", params: {...}}
          const rpcData = data as { method: string; params: unknown };
          rpcRequest = {
            method: rpcData.method,
            params: rpcData.params,
            ...(token && { token }),
          };
        } else {
          // Legacy: event name is the method, data is the params
          rpcRequest = {
            method: event,
            params: data,
            ...(token && { token }),
          };
        }

        console.log(`[cwebchat] Forwarding RPC: ${rpcRequest.method}, hasToken: ${!!rpcRequest.token}`);

        let response: unknown;

        // Handle cserv built-in procedures directly (not via RPC)
        if (rpcRequest.method === "discover") {
          // discover is a built-in cserv procedure - wrap response in RPC format
          const discoverResult = await scSocket!.invoke("discover", rpcRequest.params);
          response = { success: true, data: discoverResult };
        } else {
          // Forward as RPC request to cserv
          response = await scSocket!.invoke("rpc", rpcRequest);
        }

        // Send response back to browser client
        if (callback) {
          callback(response);
        }
      } catch (error) {
        console.error(`[cwebchat] RPC error for ${event}:`, error);
        if (callback) {
          callback({
            error: {
              code: "RPC_ERROR",
              message: error instanceof Error ? error.message : "Unknown error",
            },
          });
        }
      }
    });

    socket.on("disconnect", () => {
      console.log("[cwebchat] Browser client disconnected:", socket.id);
    });
  });

  // Handle cserv disconnection
  if (scSocket) {
    (async () => {
      for await (const _event of scSocket!.listener("disconnect")) {
        console.warn("[cwebchat] Disconnected from cserv, will reconnect...");
        scSocket = null;
      }
    })();
  }

  httpServer.listen(port, () => {
    console.log(`[cwebchat] Server ready at http://${hostname}:${port}`);
  });
});
