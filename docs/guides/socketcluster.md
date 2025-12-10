# SocketCluster API Reference for TypeScript Integration

This document provides a comprehensive reference for integrating SocketCluster into TypeScript projects. SocketCluster is a highly scalable real-time framework built on WebSockets, featuring pub/sub channels, RPC, JWT authentication, and automatic reconnection.

## Table of Contents

- [Getting Started](#getting-started)
- [Core Concepts](#core-concepts)
- [Server API](#server-api)
- [Client API](#client-api)
- [Channels](#channels)
- [Authentication](#authentication)
- [Middleware](#middleware)
- [Streams and Backpressure](#streams-and-backpressure)
- [Error Handling](#error-handling)
- [Production Deployment](#production-deployment)

---

## Getting Started

### Installation

```bash
# Server
npm install socketcluster-server

# Client
npm install socketcluster-client

# TypeScript type definitions
npm install --save-dev @types/socketcluster-server
npm install --save-dev @types/socketcluster-client
```

### Basic Server Setup

```typescript
import http from 'http';
import socketClusterServer from 'socketcluster-server';
import { AGServer, AGServerSocket } from 'socketcluster-server';

const httpServer = http.createServer();
const agServer: AGServer = socketClusterServer.attach(httpServer, {
  // Server options
});

httpServer.listen(8000);

// Handle connections
(async () => {
  for await (const { socket } of agServer.listener('connection')) {
    handleSocket(socket);
  }
})();

async function handleSocket(socket: AGServerSocket): Promise<void> {
  console.log('Client connected:', socket.id);
}
```

### Basic Client Setup

```typescript
import socketClusterClient from 'socketcluster-client';
import { AGClientSocket } from 'socketcluster-client';

const socket: AGClientSocket = socketClusterClient.create({
  hostname: 'localhost',
  port: 8000,
});

// Handle connection
(async () => {
  for await (const event of socket.listener('connect')) {
    console.log('Connected:', event);
  }
})();
```

---

## Core Concepts

### Communication Patterns

SocketCluster supports three main communication patterns:

| Pattern | Description | Method |
|---------|-------------|--------|
| **Transmit** | One-way message, no response expected | `transmit()` |
| **Invoke** | RPC call, expects response | `invoke()` |
| **Pub/Sub** | Channel-based broadcasting | `subscribe()`, `publish()` |

### Async Streams

SocketCluster uses async iterables for event handling:

```typescript
// Consuming events with for-await-of
for await (const data of socket.listener('connect')) {
  console.log('Connected:', data);
}

// Consuming channel messages
const channel = socket.subscribe('my-channel');
for await (const message of channel) {
  console.log('Received:', message);
}
```

### Socket States

```typescript
// Connection states
type SocketState = 'connecting' | 'open' | 'closed';

// Auth states
type AuthState = 'authenticated' | 'unauthenticated';

// Channel states
type ChannelState = 'subscribed' | 'pending' | 'unsubscribed';
```

---

## Server API

### socketClusterServer Module

```typescript
import socketClusterServer from 'socketcluster-server';

// Attach to existing HTTP server
const agServer = socketClusterServer.attach(httpServer, options);

// Or create standalone server
const agServer = socketClusterServer.listen(8000, options);
```

### AGServer

The main server class that manages connections and pub/sub.

#### Constructor Options

```typescript
interface AGServerOptions {
  // Connection
  wsEngine?: string;                    // WebSocket engine (default: 'ws')
  handshakeTimeout?: number;            // Handshake timeout in ms (default: 10000)
  ackTimeout?: number;                  // Invoke timeout in ms (default: 10000)
  pingInterval?: number;                // Keep-alive interval in ms (default: 8000)
  pingTimeout?: number;                 // Ping response timeout in ms

  // Authentication
  authKey?: string;                     // JWT signing key
  authAlgorithm?: string;               // JWT algorithm (default: 'HS256')
  authDefaultExpiry?: number;           // Token expiry in seconds
  authSignAsync?: boolean;              // Async token signing
  authVerifyAsync?: boolean;            // Async token verification

  // Pub/Sub
  socketChannelLimit?: number;          // Max channels per socket (default: 1000)
  allowClientPublish?: boolean;         // Allow client-side publishing

  // HTTP
  path?: string;                        // WebSocket path (default: '/socketcluster/')
  origins?: string;                     // Allowed origins
}
```

#### Properties

```typescript
interface AGServer {
  // Core properties
  readonly exchange: AGExchange;        // Server-side pub/sub client
  readonly clients: { [id: string]: AGServerSocket };  // Connected clients
  readonly clientsCount: number;        // Number of connected clients
  readonly pendingClients: { [id: string]: AGServerSocket };
  readonly pendingClientsCount: number;

  // Server info
  readonly httpServer: http.Server;
  readonly secure: boolean;
  readonly host: string;
  readonly sourcePort: number;

  // Configuration
  readonly ackTimeout: number;
  readonly handshakeTimeout: number;
  readonly pingInterval: number;
  readonly authKey: string;
}
```

#### Methods

```typescript
// Middleware
setMiddleware(type: MiddlewareType, handler: MiddlewareHandler): void;
removeMiddleware(type: MiddlewareType, handler: MiddlewareHandler): void;

// Event listeners
listener(eventName: string): AsyncIterableIterator<any>;
closeListener(eventName: string): void;
closeAllListeners(): void;

// Server control
close(): Promise<void>;

// Backpressure monitoring
getListenerBackpressure(eventName: string): number;
getAllListenersBackpressure(): number;
```

#### Events

```typescript
// Connection lifecycle
for await (const { socket } of agServer.listener('connection')) {
  // Socket completed handshake
}

for await (const { socket, code, reason } of agServer.listener('disconnection')) {
  // Socket disconnected after being connected
}

for await (const { socket } of agServer.listener('handshake')) {
  // Socket created, handshake in progress
}

for await (const { socket, code, reason } of agServer.listener('connectionAbort')) {
  // Socket disconnected during handshake
}

// Authentication
for await (const { socket, authToken } of agServer.listener('authentication')) {
  // Socket authenticated
}

for await (const { socket, oldAuthToken } of agServer.listener('deauthentication')) {
  // Socket deauthenticated
}

// Pub/Sub
for await (const { socket, channel } of agServer.listener('subscription')) {
  // Socket subscribed to channel
}

for await (const { socket, channel } of agServer.listener('unsubscription')) {
  // Socket unsubscribed from channel
}

// Errors
for await (const { error } of agServer.listener('error')) {
  console.error('Server error:', error);
}

for await (const { warning } of agServer.listener('warning')) {
  console.warn('Server warning:', warning);
}

// Ready
for await (const _ of agServer.listener('ready')) {
  console.log('Server ready');
}
```

### AGServerSocket

Represents a server-side socket connection.

#### Properties

```typescript
interface AGServerSocket {
  // Identification
  readonly id: string;                  // Socket ID
  readonly request: http.IncomingMessage;  // HTTP request
  readonly remoteAddress: string;       // Client IP
  readonly remotePort: number;          // Client port

  // State
  readonly state: 'connecting' | 'open' | 'closed';
  readonly authState: 'authenticated' | 'unauthenticated';
  readonly authToken: object | null;    // Current auth token

  // Constants
  readonly CONNECTING: string;
  readonly OPEN: string;
  readonly CLOSED: string;
  readonly AUTHENTICATED: string;
  readonly UNAUTHENTICATED: string;
}
```

#### Methods

```typescript
// Connection
disconnect(code?: number, reason?: string): void;

// Authentication
setAuthToken(data: object, options?: AuthTokenOptions): Promise<void>;
deauthenticate(): Promise<void>;

// Communication - Transmit (one-way)
transmit(receiverName: string, data: any): void;

// Communication - Invoke (RPC)
invoke(procedureName: string, data: any): Promise<any>;

// Raw messaging
send(data: any, options?: { batch?: boolean }): void;

// Pub/Sub
subscriptions(): string[];
isSubscribed(channelName: string): boolean;
kickOut(channelName?: string, message?: string): Promise<void>;

// Streams
listener(eventName: string): AsyncIterableIterator<any>;
receiver(receiverName: string): AsyncIterableIterator<any>;
procedure(procedureName: string): AsyncIterableIterator<any>;

// Stream control
closeListener(eventName: string): void;
closeReceiver(receiverName: string): void;
closeProcedure(procedureName: string): void;
closeAllListeners(): void;
closeAllReceivers(): void;
closeAllProcedures(): void;

// Backpressure
getBackpressure(): number;
getListenerBackpressure(eventName: string): number;
getReceiverBackpressure(receiverName: string): number;
getProcedureBackpressure(procedureName: string): number;
getAllListenersBackpressure(): number;
getAllReceiversBackpressure(): number;
getAllProceduresBackpressure(): number;
getInboundBackpressure(): number;
getOutboundBackpressure(): number;
```

#### Events

```typescript
// Connection
for await (const status of socket.listener('connect')) {
  console.log('Socket connected:', status);
}

for await (const { code, reason } of socket.listener('disconnect')) {
  console.log('Socket disconnected:', code, reason);
}

for await (const { code, reason } of socket.listener('connectAbort')) {
  console.log('Connection aborted:', code, reason);
}

// Authentication
for await (const { authToken } of socket.listener('authenticate')) {
  console.log('Authenticated:', authToken);
}

for await (const { oldAuthToken } of socket.listener('deauthenticate')) {
  console.log('Deauthenticated');
}

// Pub/Sub
for await (const { channel, subscriptionOptions } of socket.listener('subscribe')) {
  console.log('Subscribed to:', channel);
}

for await (const { channel } of socket.listener('unsubscribe')) {
  console.log('Unsubscribed from:', channel);
}

// Messages
for await (const data of socket.listener('message')) {
  console.log('Raw message:', data);
}

// Errors
for await (const { error } of socket.listener('error')) {
  console.error('Socket error:', error);
}
```

#### Receiving Transmits and Procedures

```typescript
// Receive transmits (one-way messages)
(async () => {
  for await (const data of socket.receiver('customEvent')) {
    console.log('Received:', data);
  }
})();

// Handle procedures (RPC with response)
(async () => {
  for await (const request of socket.procedure('customProcedure')) {
    try {
      const result = await processRequest(request.data);
      request.end(result);
    } catch (error) {
      request.error(error);
    }
  }
})();
```

### AGExchange

Server-side pub/sub client for publishing and subscribing to channels.

#### Methods

```typescript
interface AGExchange {
  // Publishing
  transmitPublish(channel: string, data: any): void;
  invokePublish(channel: string, data: any): Promise<void>;

  // Subscribing
  subscribe(channelName: string): AGChannel;
  unsubscribe(channelName: string): void;
  channel(channelName: string): AGChannel;

  // Status
  isSubscribed(channelName: string, includePending?: boolean): boolean;
  subscriptions(includePending?: boolean): string[];

  // Stream control
  closeChannel(channelName: string): void;
  killChannel(channelName: string): void;
  closeAllChannels(): void;
  killAllChannels(): void;

  // Backpressure
  getBackpressure(): number;
  getAllChannelsBackpressure(): number;
}
```

#### Usage Example

```typescript
const exchange = agServer.exchange;

// Publish to all subscribers
exchange.transmitPublish('news', { headline: 'Breaking news!' });

// Publish with acknowledgment
await exchange.invokePublish('alerts', { level: 'critical' });

// Subscribe server-side
const channel = exchange.subscribe('internal-events');
for await (const message of channel) {
  console.log('Internal event:', message);
}
```

---

## Client API

### socketClusterClient Module

```typescript
import socketClusterClient from 'socketcluster-client';

const socket = socketClusterClient.create(options);
```

### Client Options

```typescript
interface ClientOptions {
  // Connection
  hostname?: string;                    // Server hostname
  port?: number;                        // Server port (default: 80/443)
  secure?: boolean;                     // Use WSS (default: false)
  path?: string;                        // WebSocket path (default: '/socketcluster/')

  // Timeouts
  connectTimeout?: number;              // Connection timeout in ms
  ackTimeout?: number;                  // Invoke timeout in ms (default: 10000)

  // Reconnection
  autoConnect?: boolean;                // Connect on create (default: true)
  autoReconnect?: boolean;              // Auto reconnect (default: true)
  autoReconnectOptions?: {
    initialDelay?: number;              // Initial delay in ms (default: 10000)
    randomness?: number;                // Randomness factor in ms (default: 10000)
    multiplier?: number;                // Delay multiplier (default: 1.5)
    maxDelay?: number;                  // Max delay in ms (default: 60000)
  };

  // Subscriptions
  autoSubscribeOnConnect?: boolean;     // Resubscribe on reconnect (default: true)

  // Batching
  batchOnHandshake?: boolean;           // Batch initial messages
  batchOnHandshakeDuration?: number;    // Batch window in ms
  batchInterval?: number;               // Ongoing batch interval in ms

  // Authentication
  authTokenName?: string;               // localStorage key (default: 'socketcluster.authToken')

  // Query parameters
  query?: { [key: string]: string };    // Handshake query params

  // Custom codec
  codecEngine?: CodecEngine;            // Custom serialization
}
```

### AGClientSocket

The client socket class.

#### Properties

```typescript
interface AGClientSocket {
  // Identification
  readonly id: string;                  // Socket ID (changes on reconnect)
  readonly clientId: string;            // Persistent client ID

  // State
  readonly state: 'connecting' | 'open' | 'closed';
  readonly authState: 'authenticated' | 'unauthenticated';
  readonly authToken: object | null;    // Current auth token
  readonly signedAuthToken: string | null;

  // Reconnection
  readonly pendingReconnect: boolean;
  readonly pendingReconnectTimeout: number;
  readonly connectAttempts: number;

  // Constants
  readonly CONNECTING: string;
  readonly OPEN: string;
  readonly CLOSED: string;
  readonly AUTHENTICATED: string;
  readonly UNAUTHENTICATED: string;
}
```

#### Connection Methods

```typescript
// Connect/disconnect
connect(): void;
disconnect(code?: number, reason?: string): void;
reconnect(code?: number, reason?: string): void;

// State checks
isConnected(): boolean;
```

#### Communication Methods

```typescript
// Transmit - one-way message
transmit(receiverName: string, data: any): void;

// Invoke - RPC call with response
invoke(procedureName: string, data: any): Promise<any>;

// Raw messaging
send(data: any, options?: { batch?: boolean }): void;
```

#### Authentication Methods

```typescript
// Authenticate with signed token
authenticate(signedAuthToken: string): Promise<void>;

// Remove authentication
deauthenticate(): Promise<void>;
```

#### Pub/Sub Methods

```typescript
// Subscribe to channel
subscribe(channelName: string, options?: SubscribeOptions): AGChannel;

// Unsubscribe from channel
unsubscribe(channelName: string): void;

// Get channel reference (without subscribing)
channel(channelName: string): AGChannel;

// Check subscription status
isSubscribed(channelName: string, includePending?: boolean): boolean;
subscriptions(includePending?: boolean): string[];

// Publish
transmitPublish(channelName: string, data: any): void;
invokePublish(channelName: string, data: any): Promise<void>;
```

#### Stream Methods

```typescript
// Event listeners
listener(eventName: string): AsyncIterableIterator<any>;
closeListener(eventName: string): void;
closeAllListeners(): void;

// Receivers (for transmit)
receiver(receiverName: string): AsyncIterableIterator<any>;
closeReceiver(receiverName: string): void;
closeAllReceivers(): void;

// Procedures (for invoke - server to client RPC)
procedure(procedureName: string): AsyncIterableIterator<any>;
closeProcedure(procedureName: string): void;
closeAllProcedures(): void;

// Channels
closeChannel(channelName: string): void;
closeAllChannels(): void;

// Close everything
closeAllStreams(): void;
```

#### Backpressure Methods

```typescript
getBackpressure(): number;
getListenerBackpressure(eventName: string): number;
getReceiverBackpressure(receiverName: string): number;
getProcedureBackpressure(procedureName: string): number;
getAllListenersBackpressure(): number;
getAllReceiversBackpressure(): number;
getAllProceduresBackpressure(): number;
```

#### Client Events

```typescript
// Connection
for await (const status of socket.listener('connect')) {
  console.log('Connected:', status.id, status.isAuthenticated);
}

for await (const { code, reason } of socket.listener('disconnect')) {
  console.log('Disconnected:', code, reason);
}

for await (const { code, reason } of socket.listener('connectAbort')) {
  console.log('Connection aborted:', code, reason);
}

for await (const _ of socket.listener('connecting')) {
  console.log('Connecting...');
}

// Authentication
for await (const { signedAuthToken, authToken } of socket.listener('authenticate')) {
  console.log('Authenticated:', authToken);
}

for await (const { oldSignedAuthToken, oldAuthToken } of socket.listener('deauthenticate')) {
  console.log('Deauthenticated');
}

for await (const data of socket.listener('authStateChange')) {
  console.log('Auth state:', data.oldAuthState, '->', data.newAuthState);
}

// Subscriptions
for await (const { channel, subscriptionOptions } of socket.listener('subscribe')) {
  console.log('Subscribed to:', channel);
}

for await (const { error, channel, subscriptionOptions } of socket.listener('subscribeFail')) {
  console.log('Subscribe failed:', channel, error);
}

for await (const { channel } of socket.listener('unsubscribe')) {
  console.log('Unsubscribed from:', channel);
}

// Errors
for await (const { error } of socket.listener('error')) {
  console.error('Socket error:', error);
}
```

---

## Channels

### AGChannel

Represents a pub/sub channel.

#### Properties

```typescript
interface AGChannel {
  readonly name: string;
  readonly state: 'subscribed' | 'pending' | 'unsubscribed';
  readonly options: ChannelOptions;

  // Constants
  readonly SUBSCRIBED: string;
  readonly PENDING: string;
  readonly UNSUBSCRIBED: string;
}

interface ChannelOptions {
  waitForAuth?: boolean;               // Wait for auth before subscribing
  priority?: number;                   // Subscription priority
  data?: any;                          // Custom data for middleware
}
```

#### Methods

```typescript
// Subscription control
subscribe(options?: ChannelOptions): void;
unsubscribe(): void;
isSubscribed(includePending?: boolean): boolean;

// Publishing
transmitPublish(data: any): void;
invokePublish(data: any): Promise<void>;

// Event listeners
listener(eventName: string): AsyncIterableIterator<any>;
closeListener(eventName: string): void;
closeAllListeners(): void;

// Stream control
close(): void;
kill(): void;
closeOutput(): void;
killOutput(): void;

// Backpressure
getBackpressure(): number;
getOutputBackpressure(): number;
getListenerBackpressure(eventName: string): number;
getAllListenersBackpressure(): number;
```

#### Channel Events

```typescript
const channel = socket.subscribe('my-channel');

// Subscription events
for await (const { subscriptionOptions } of channel.listener('subscribe')) {
  console.log('Subscribed');
}

for await (const { error, subscriptionOptions } of channel.listener('subscribeFail')) {
  console.log('Subscribe failed:', error);
}

for await (const _ of channel.listener('unsubscribe')) {
  console.log('Unsubscribed');
}

// State changes
for await (const data of channel.listener('subscribeStateChange')) {
  console.log('State:', data.oldChannelState, '->', data.newChannelState);
}

// Receive channel messages
for await (const message of channel) {
  console.log('Channel message:', message);
}
```

### Pub/Sub Examples

```typescript
// Client: Subscribe and consume
const channel = socket.subscribe('chat-room-1');

(async () => {
  for await (const message of channel) {
    console.log('Chat message:', message);
  }
})();

// Client: Publish
socket.transmitPublish('chat-room-1', {
  user: 'john',
  text: 'Hello everyone!',
});

// Client: Publish with acknowledgment
try {
  await socket.invokePublish('chat-room-1', {
    user: 'john',
    text: 'Important message',
  });
  console.log('Message delivered');
} catch (error) {
  console.error('Publish failed:', error);
}

// Server: Broadcast to channel
agServer.exchange.transmitPublish('notifications', {
  type: 'alert',
  message: 'System maintenance scheduled',
});
```

---

## Authentication

SocketCluster uses JWT (JSON Web Tokens) for authentication.

### Server-Side Authentication

```typescript
// Configure auth key in server options
const agServer = socketClusterServer.attach(httpServer, {
  authKey: 'your-secret-key',
  authAlgorithm: 'HS256',
  authDefaultExpiry: 86400,  // 24 hours
});

// Set auth token on socket
(async () => {
  for await (const request of socket.procedure('login')) {
    const { username, password } = request.data;

    try {
      const user = await validateCredentials(username, password);

      // Set auth token
      await socket.setAuthToken({
        userId: user.id,
        username: user.username,
        roles: user.roles,
      });

      request.end({ success: true });
    } catch (error) {
      request.error(error);
    }
  }
})();

// Remove auth token
await socket.deauthenticate();
```

### Auth Token Options

```typescript
interface AuthTokenOptions {
  expiresIn?: number;                  // Expiry in seconds
  algorithm?: string;                  // JWT algorithm
}

await socket.setAuthToken(
  { userId: '123', role: 'admin' },
  { expiresIn: 3600 }  // 1 hour
);
```

### Client-Side Authentication

```typescript
// Login via RPC
async function login(username: string, password: string): Promise<void> {
  try {
    const result = await socket.invoke('login', { username, password });
    console.log('Login successful:', result);
  } catch (error) {
    console.error('Login failed:', error);
  }
}

// Check auth state
console.log('Auth state:', socket.authState);
console.log('Auth token:', socket.authToken);

// Listen for auth changes
for await (const { authToken } of socket.listener('authenticate')) {
  console.log('Authenticated as:', authToken.username);
}

// Manual token authentication
await socket.authenticate(signedTokenString);

// Logout
await socket.deauthenticate();
```

### Auth-Dependent Subscriptions

```typescript
// Subscribe only after authentication
const channel = socket.subscribe('private-channel', {
  waitForAuth: true,
});
```

---

## Middleware

Middleware allows you to intercept and control actions.

### Middleware Types

```typescript
enum MiddlewareType {
  MIDDLEWARE_HANDSHAKE = 'handshake',
  MIDDLEWARE_INBOUND_RAW = 'inboundRaw',
  MIDDLEWARE_INBOUND = 'inbound',
  MIDDLEWARE_OUTBOUND = 'outbound',
}
```

### Setting Up Middleware

```typescript
import { AGAction } from 'socketcluster-server';

// Handshake middleware
agServer.setMiddleware(
  agServer.MIDDLEWARE_HANDSHAKE,
  async (middlewareStream: AsyncIterableIterator<AGAction>) => {
    for await (const action of middlewareStream) {
      // Check IP, headers, etc.
      if (isBlacklisted(action.request.socket.remoteAddress)) {
        const error = new Error('IP blocked');
        error.name = 'BlockedIPError';
        action.block(error);
        continue;
      }
      action.allow();
    }
  }
);

// Inbound middleware (client -> server)
agServer.setMiddleware(
  agServer.MIDDLEWARE_INBOUND,
  async (middlewareStream: AsyncIterableIterator<AGAction>) => {
    for await (const action of middlewareStream) {
      if (action.type === AGAction.PUBLISH_IN) {
        // Validate publish permissions
        if (!canPublish(action.socket.authToken, action.channel)) {
          action.block(new Error('Not authorized to publish'));
          continue;
        }
      }

      if (action.type === AGAction.SUBSCRIBE) {
        // Validate subscribe permissions
        if (!canSubscribe(action.socket.authToken, action.channel)) {
          action.block(new Error('Not authorized to subscribe'));
          continue;
        }
      }

      action.allow();
    }
  }
);

// Outbound middleware (server -> client)
agServer.setMiddleware(
  agServer.MIDDLEWARE_OUTBOUND,
  async (middlewareStream: AsyncIterableIterator<AGAction>) => {
    for await (const action of middlewareStream) {
      if (action.type === AGAction.PUBLISH_OUT) {
        // Filter or transform outbound messages
        if (shouldFilter(action.data)) {
          action.block(new Error('Message filtered'));
          continue;
        }
      }
      action.allow();
    }
  }
);
```

### AGAction

Represents an action in middleware.

#### Action Types

| Type | Description | Available Properties |
|------|-------------|---------------------|
| `HANDSHAKE_WS` | WebSocket handshake | `type`, `request` |
| `HANDSHAKE_SC` | SocketCluster handshake | `type`, `request`, `socket` |
| `MESSAGE` | Raw message | `type`, `socket`, `data` |
| `TRANSMIT` | Transmit action | `type`, `socket`, `receiver`, `data` |
| `INVOKE` | Invoke action | `type`, `socket`, `procedure`, `data` |
| `SUBSCRIBE` | Subscribe action | `type`, `socket`, `channel`, `data` |
| `PUBLISH_IN` | Inbound publish | `type`, `socket`, `channel`, `data` |
| `PUBLISH_OUT` | Outbound publish | `type`, `socket`, `channel`, `data` |
| `AUTHENTICATE` | Authentication | `type`, `socket`, `signedAuthToken`, `authToken` |

#### Action Properties

```typescript
interface AGAction {
  readonly type: string;
  readonly request?: http.IncomingMessage;
  readonly socket?: AGServerSocket;
  readonly data?: any;
  readonly receiver?: string;
  readonly procedure?: string;
  readonly channel?: string;
  readonly signedAuthToken?: string | null;
  readonly authToken?: object | null;
  readonly outcome: 'allowed' | 'blocked' | null;

  // Methods
  allow(packet?: any): void;
  block(error: Error): void;
}
```

### Middleware Examples

```typescript
// Rate limiting middleware
const rateLimiter = new Map<string, number>();

agServer.setMiddleware(
  agServer.MIDDLEWARE_INBOUND,
  async (middlewareStream) => {
    for await (const action of middlewareStream) {
      const socketId = action.socket.id;
      const now = Date.now();
      const lastAction = rateLimiter.get(socketId) || 0;

      if (now - lastAction < 100) {  // 100ms minimum between actions
        action.block(new Error('Rate limited'));
        continue;
      }

      rateLimiter.set(socketId, now);
      action.allow();
    }
  }
);

// Channel authorization
agServer.setMiddleware(
  agServer.MIDDLEWARE_INBOUND,
  async (middlewareStream) => {
    for await (const action of middlewareStream) {
      if (action.type === AGAction.SUBSCRIBE) {
        const channel = action.channel;
        const token = action.socket.authToken;

        // Private channels require authentication
        if (channel.startsWith('private-')) {
          if (!token) {
            action.block(new Error('Authentication required'));
            continue;
          }

          // Check if user has access
          if (!hasChannelAccess(token.userId, channel)) {
            action.block(new Error('Access denied'));
            continue;
          }
        }
      }

      action.allow();
    }
  }
);
```

---

## Streams and Backpressure

### Stream Architecture

SocketCluster uses async streams throughout:

- **Listener streams**: For events (`socket.listener('connect')`)
- **Receiver streams**: For transmit messages (`socket.receiver('event')`)
- **Procedure streams**: For RPC calls (`socket.procedure('method')`)
- **Channel streams**: For pub/sub messages (`channel`)

### Consuming Streams

```typescript
// Basic consumption
(async () => {
  for await (const data of socket.listener('connect')) {
    console.log('Connected:', data);
  }
})();

// Handle multiple streams concurrently
async function handleSocket(socket: AGServerSocket): Promise<void> {
  // Start all handlers concurrently
  handleEvents(socket);
  handleMessages(socket);
  handleProcedures(socket);
}

async function handleEvents(socket: AGServerSocket): Promise<void> {
  for await (const { code, reason } of socket.listener('disconnect')) {
    console.log('Disconnected:', code);
    break;
  }
}

async function handleMessages(socket: AGServerSocket): Promise<void> {
  for await (const data of socket.receiver('chat')) {
    await processMessage(data);
  }
}

async function handleProcedures(socket: AGServerSocket): Promise<void> {
  for await (const request of socket.procedure('getUser')) {
    const user = await fetchUser(request.data.userId);
    request.end(user);
  }
}
```

### Backpressure Monitoring

Backpressure occurs when consumers can't keep up with producers:

```typescript
// Check socket backpressure
const pressure = socket.getBackpressure();
if (pressure > 1000) {
  console.warn('High backpressure:', pressure);
}

// Check specific stream backpressure
const listenerPressure = socket.getListenerBackpressure('message');
const receiverPressure = socket.getReceiverBackpressure('chat');
const procedurePressure = socket.getProcedureBackpressure('getData');

// Aggregate backpressure
const allListeners = socket.getAllListenersBackpressure();
const allReceivers = socket.getAllReceiversBackpressure();
const allProcedures = socket.getAllProceduresBackpressure();

// Inbound/outbound backpressure
const inbound = socket.getInboundBackpressure();
const outbound = socket.getOutboundBackpressure();
```

### Backpressure Protection

```typescript
// Disconnect slow clients via middleware
agServer.setMiddleware(
  agServer.MIDDLEWARE_INBOUND_RAW,
  async (middlewareStream) => {
    for await (const action of middlewareStream) {
      const backpressure = action.socket.getBackpressure();

      if (backpressure > 10000) {
        action.socket.disconnect(4001, 'Backpressure too high');
        action.block(new Error('Disconnected due to backpressure'));
        continue;
      }

      action.allow();
    }
  }
);
```

### Stream Cleanup

```typescript
// Close specific streams
socket.closeListener('connect');
socket.closeReceiver('chat');
socket.closeProcedure('getData');

// Close all streams of a type
socket.closeAllListeners();
socket.closeAllReceivers();
socket.closeAllProcedures();

// Kill streams (immediate, no cleanup)
socket.killListener('connect');
socket.killAllListeners();

// Close everything
socket.closeAllStreams();
```

---

## Error Handling

### Error Types

```typescript
// Standard SocketCluster errors
interface BadConnectionError extends Error {
  name: 'BadConnectionError';
}

interface TimeoutError extends Error {
  name: 'TimeoutError';
}

interface AuthError extends Error {
  name: 'AuthError';
}
```

### Client Error Handling

```typescript
// Listen for errors
(async () => {
  for await (const { error } of socket.listener('error')) {
    console.error('Socket error:', error.name, error.message);

    if (error.name === 'BadConnectionError') {
      // Connection lost
    } else if (error.name === 'TimeoutError') {
      // Request timed out
    }
  }
})();

// Handle invoke errors
try {
  const result = await socket.invoke('getData', { id: '123' });
} catch (error) {
  if (error.name === 'TimeoutError') {
    console.error('Request timed out');
  } else if (error.name === 'BadConnectionError') {
    console.error('Connection lost during request');
  } else {
    console.error('Server error:', error.message);
  }
}

// Handle publish errors
try {
  await socket.invokePublish('channel', data);
} catch (error) {
  console.error('Publish failed:', error);
}
```

### Server Error Handling

```typescript
// Handle server errors
(async () => {
  for await (const { error } of agServer.listener('error')) {
    console.error('Server error:', error);
  }
})();

// Handle warnings
(async () => {
  for await (const { warning } of agServer.listener('warning')) {
    console.warn('Server warning:', warning);
  }
})();

// Handle socket errors
(async () => {
  for await (const { socket } of agServer.listener('connection')) {
    (async () => {
      for await (const { error } of socket.listener('error')) {
        console.error(`Socket ${socket.id} error:`, error);
      }
    })();
  }
})();
```

### Procedure Error Responses

```typescript
// Server: Return errors from procedures
(async () => {
  for await (const request of socket.procedure('validateData')) {
    try {
      const result = await validate(request.data);
      request.end(result);
    } catch (error) {
      // Send error back to client
      request.error(error);
    }
  }
})();

// Client: Handle procedure errors
try {
  await socket.invoke('validateData', { invalid: 'data' });
} catch (error) {
  console.error('Validation error:', error.message);
}
```

---

## Production Deployment

### Server Configuration

```typescript
const agServer = socketClusterServer.attach(httpServer, {
  // Authentication
  authKey: process.env.AUTH_SECRET_KEY,
  authAlgorithm: 'HS256',
  authDefaultExpiry: 86400,

  // Timeouts
  handshakeTimeout: 10000,
  ackTimeout: 10000,
  pingInterval: 8000,
  pingTimeout: 20000,

  // Limits
  socketChannelLimit: 1000,

  // Security
  allowClientPublish: true,  // Set false if using middleware
  origins: '*',  // Configure for production
});
```

### SSL/TLS Configuration

```typescript
import https from 'https';
import fs from 'fs';

const httpsServer = https.createServer({
  key: fs.readFileSync('/path/to/key.pem'),
  cert: fs.readFileSync('/path/to/cert.pem'),
});

const agServer = socketClusterServer.attach(httpsServer, {
  // options
});

httpsServer.listen(443);
```

### Graceful Shutdown

```typescript
async function shutdown(): Promise<void> {
  console.log('Shutting down...');

  // Stop accepting new connections
  await agServer.close();

  // Close HTTP server
  await new Promise<void>((resolve) => {
    httpServer.close(() => resolve());
  });

  console.log('Shutdown complete');
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
```

### Horizontal Scaling

For horizontal scaling, use a broker like `ag-simple-broker` or Redis:

```typescript
import { AGSimpleBroker } from 'ag-simple-broker';

const broker = new AGSimpleBroker();

const agServer = socketClusterServer.attach(httpServer, {
  brokerEngine: broker,
});
```

### Best Practices

1. **Always handle errors**: Attach error listeners to prevent unhandled exceptions
2. **Monitor backpressure**: Disconnect slow clients to protect server resources
3. **Use middleware**: Implement authorization and rate limiting
4. **Secure auth keys**: Use strong, unique keys for JWT signing
5. **Enable SSL/TLS**: Use HTTPS/WSS in production
6. **Handle reconnection**: Client automatically reconnects, but handle state restoration
7. **Clean up streams**: Close streams when components unmount

### Complete Server Example

```typescript
import http from 'http';
import socketClusterServer, { AGServer, AGServerSocket, AGAction } from 'socketcluster-server';

const httpServer = http.createServer();
const agServer: AGServer = socketClusterServer.attach(httpServer, {
  authKey: process.env.AUTH_KEY || 'default-secret-key',
  ackTimeout: 10000,
});

// Handle errors
(async () => {
  for await (const { error } of agServer.listener('error')) {
    console.error('Server error:', error);
  }
})();

// Handle connections
(async () => {
  for await (const { socket } of agServer.listener('connection')) {
    console.log(`Client connected: ${socket.id}`);
    handleSocket(socket);
  }
})();

async function handleSocket(socket: AGServerSocket): Promise<void> {
  // Handle disconnection
  (async () => {
    for await (const { code, reason } of socket.listener('disconnect')) {
      console.log(`Client ${socket.id} disconnected: ${code}`);
    }
  })();

  // Handle login
  (async () => {
    for await (const request of socket.procedure('login')) {
      try {
        const { username, password } = request.data;
        const user = await authenticate(username, password);
        await socket.setAuthToken({ userId: user.id, username: user.username });
        request.end({ success: true, user: { id: user.id, username: user.username } });
      } catch (error) {
        request.error(error);
      }
    }
  })();

  // Handle messages
  (async () => {
    for await (const message of socket.receiver('chat')) {
      // Broadcast to channel
      agServer.exchange.transmitPublish('chat-room', {
        user: socket.authToken?.username || 'anonymous',
        message,
        timestamp: Date.now(),
      });
    }
  })();
}

// Middleware for authorization
agServer.setMiddleware(
  agServer.MIDDLEWARE_INBOUND,
  async (middlewareStream) => {
    for await (const action of middlewareStream) {
      if (action.type === AGAction.SUBSCRIBE) {
        if (action.channel.startsWith('private-') && !action.socket.authToken) {
          action.block(new Error('Authentication required'));
          continue;
        }
      }
      action.allow();
    }
  }
);

httpServer.listen(8000, () => {
  console.log('SocketCluster server listening on port 8000');
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  await agServer.close();
  process.exit(0);
});

async function authenticate(username: string, password: string): Promise<{ id: string; username: string }> {
  // Implement authentication logic
  return { id: '1', username };
}
```

---

## Resources

- [Official SocketCluster Documentation](https://socketcluster.io/docs/)
- [SocketCluster GitHub](https://github.com/SocketCluster/socketcluster)
- [socketcluster-server npm](https://www.npmjs.com/package/socketcluster-server)
- [socketcluster-client npm](https://www.npmjs.com/package/socketcluster-client)
- [@types/socketcluster-server](https://www.npmjs.com/package/@types/socketcluster-server)
- [@types/socketcluster-client](https://www.npmjs.com/package/@types/socketcluster-client)
