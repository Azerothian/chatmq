// Shared SocketCluster client utilities for service connection

import type { AGClientSocket } from "socketcluster-client";
import socketClusterClient from "socketcluster-client";

import type { FunctionRegistration } from "../types/index.js";

/**
 * Configuration for creating a service client
 */
export interface ServiceClientConfig {
  /** Hostname of the cserv server */
  cservHost: string;
  /** Port of the cserv server */
  cservPort: number;
  /** Name of the service (e.g., "cdata", "cllm") */
  serviceName: string;
  /** Version of the service */
  serviceVersion: string;
  /** Functions to register with cserv */
  functions: FunctionRegistration[];
  /** Heartbeat interval in milliseconds (default: 30000) */
  heartbeatInterval?: number;
}

/**
 * Result from creating a service client
 */
export interface ServiceClientResult {
  /** The connected socket */
  socket: AGClientSocket;
  /** Function to stop the heartbeat */
  stopHeartbeat: () => void;
  /** Function to check if connected to cserv */
  isConnected: () => boolean;
}

/**
 * Create and connect a SocketCluster client to cserv
 * Handles connection, registration, and heartbeat setup
 */
export async function createServiceClient(
  config: ServiceClientConfig
): Promise<ServiceClientResult> {
  const {
    cservHost,
    cservPort,
    serviceName,
    serviceVersion,
    functions,
    heartbeatInterval = 30000,
  } = config;

  // Create socket connection
  const socket = socketClusterClient.create({
    hostname: cservHost,
    port: cservPort,
  });

  // Wait for connection
  await new Promise<void>((resolve, reject) => {
    (async () => {
      for await (const event of socket.listener("connect")) {
        console.warn(`[${serviceName}] Connected to cserv:`, event);
        resolve();
        break;
      }
    })();

    (async () => {
      for await (const event of socket.listener("error")) {
        const errorEvent = event as { error?: Error };
        console.error(`[${serviceName}] Connection error:`, errorEvent.error);
        reject(errorEvent.error);
        break;
      }
    })();
  });

  // Register with cserv
  const result = await socket.invoke("register", {
    name: serviceName,
    version: serviceVersion,
    functions,
  });
  console.warn(`[${serviceName}] Registered with cserv:`, result);

  // Start heartbeat
  const heartbeatTimer = startHeartbeat(socket, serviceName, heartbeatInterval);

  return {
    socket,
    stopHeartbeat: () => clearInterval(heartbeatTimer),
    isConnected: () => socket.state === "open",
  };
}

/**
 * Start a heartbeat interval for keeping the connection alive
 * @param socket - The connected socket
 * @param serviceName - Service name for logging
 * @param interval - Heartbeat interval in milliseconds (default: 30000)
 * @returns The interval timer
 */
export function startHeartbeat(
  socket: AGClientSocket,
  serviceName: string,
  interval = 30000
): NodeJS.Timeout {
  return setInterval(async () => {
    try {
      await socket.invoke("heartbeat", {});
    } catch (error) {
      console.error(`[${serviceName}] Heartbeat failed:`, error);
    }
  }, interval);
}

/**
 * Get common cserv connection config from environment variables
 */
export function getCservConfigFromEnv(): {
  cservHost: string;
  cservPort: number;
} {
  return {
    cservHost: process.env.CSERV_HOST || "localhost",
    cservPort: parseInt(process.env.CSERV_PORT || "8000", 10),
  };
}
