# OpenAI Compatible API Reference for TypeScript Integration

This document provides a comprehensive reference for integrating with OpenAI-compatible APIs using TypeScript. This covers the official OpenAI SDK as well as patterns for OpenAI-compatible endpoints from other providers.

## Table of Contents

- [Getting Started](#getting-started)
- [Core Concepts](#core-concepts)
- [Chat Completions](#chat-completions)
- [Responses API](#responses-api)
- [Streaming](#streaming)
- [Function Calling / Tools](#function-calling--tools)
- [Embeddings](#embeddings)
- [Images](#images)
- [Audio](#audio)
- [Files and Uploads](#files-and-uploads)
- [Assistants API](#assistants-api)
- [Realtime API](#realtime-api)
- [Error Handling](#error-handling)
- [OpenAI-Compatible Providers](#openai-compatible-providers)
- [Best Practices](#best-practices)

---

## Getting Started

### Installation

```bash
npm install openai
```

For Deno:
```bash
deno add jsr:@openai/openai
```

### Basic Setup

```typescript
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,  // Defaults to env variable
});

// Simple completion
const completion = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [
    { role: 'user', content: 'Hello!' },
  ],
});

console.log(completion.choices[0].message.content);
```

### Client Configuration

```typescript
const client = new OpenAI({
  apiKey: string;                      // API key (default: OPENAI_API_KEY env)
  organization?: string;               // Organization ID
  project?: string;                    // Project ID
  baseURL?: string;                    // Custom base URL
  timeout?: number;                    // Request timeout in ms (default: 600000)
  maxRetries?: number;                 // Max retries (default: 2)
  defaultHeaders?: Headers;            // Additional headers
  defaultQuery?: Record<string, string>;  // Query parameters
  dangerouslyAllowBrowser?: boolean;   // Allow browser usage (not recommended)
});
```

---

## Core Concepts

### TypeScript Types

The SDK provides full TypeScript definitions:

```typescript
import OpenAI from 'openai';
import type {
  ChatCompletion,
  ChatCompletionMessage,
  ChatCompletionMessageParam,
  ChatCompletionCreateParams,
  ChatCompletionTool,
  ChatCompletionToolChoiceOption,
} from 'openai/resources/chat/completions';
```

### Message Roles

```typescript
type MessageRole = 'system' | 'user' | 'assistant' | 'tool' | 'developer';

// System message (legacy) - sets behavior
{ role: 'system', content: 'You are a helpful assistant.' }

// Developer message (preferred) - instructions from developer
{ role: 'developer', content: 'Respond concisely.' }

// User message - from the user
{ role: 'user', content: 'Hello!' }

// Assistant message - from the model
{ role: 'assistant', content: 'Hi there!' }

// Tool message - tool call result
{ role: 'tool', tool_call_id: 'call_123', content: '{"result": 42}' }
```

### Response Structure

```typescript
interface ChatCompletion {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  choices: Choice[];
  usage: Usage;
}

interface Choice {
  index: number;
  message: ChatCompletionMessage;
  finish_reason: 'stop' | 'length' | 'tool_calls' | 'content_filter';
}

interface ChatCompletionMessage {
  role: 'assistant';
  content: string | null;
  tool_calls?: ToolCall[];
  refusal?: string | null;
}

interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}
```

---

## Chat Completions

### Basic Request

```typescript
const completion = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [
    { role: 'developer', content: 'You are a helpful assistant.' },
    { role: 'user', content: 'What is the capital of France?' },
  ],
});

console.log(completion.choices[0].message.content);
```

### Request Parameters

```typescript
interface ChatCompletionCreateParams {
  // Required
  model: string;                       // Model ID (e.g., 'gpt-4o', 'gpt-4o-mini')
  messages: ChatCompletionMessageParam[];

  // Sampling
  temperature?: number;                // 0-2, higher = more random (default: 1)
  top_p?: number;                      // 0-1, nucleus sampling (default: 1)
  n?: number;                          // Number of completions (default: 1)
  max_tokens?: number;                 // Max tokens to generate
  max_completion_tokens?: number;      // Alias for max_tokens

  // Control
  stop?: string | string[];            // Stop sequences
  presence_penalty?: number;           // -2 to 2, penalize repeated tokens
  frequency_penalty?: number;          // -2 to 2, penalize frequent tokens
  logit_bias?: Record<string, number>; // Token bias adjustments

  // Output
  response_format?: ResponseFormat;    // Output format specification
  seed?: number;                       // For reproducibility

  // Tools
  tools?: ChatCompletionTool[];        // Available functions
  tool_choice?: ToolChoice;            // Tool selection strategy

  // Streaming
  stream?: boolean;                    // Enable streaming
  stream_options?: StreamOptions;      // Streaming configuration

  // Metadata
  user?: string;                       // End-user identifier
  metadata?: Record<string, string>;   // Custom metadata
}
```

### Response Formats

```typescript
// JSON mode
const completion = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'List 3 colors as JSON' }],
  response_format: { type: 'json_object' },
});

// Structured output with schema
const completion = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Extract user info' }],
  response_format: {
    type: 'json_schema',
    json_schema: {
      name: 'user_info',
      strict: true,
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          age: { type: 'number' },
        },
        required: ['name', 'age'],
        additionalProperties: false,
      },
    },
  },
});
```

### Multi-turn Conversations

```typescript
const messages: ChatCompletionMessageParam[] = [
  { role: 'developer', content: 'You are a helpful assistant.' },
];

async function chat(userMessage: string): Promise<string> {
  messages.push({ role: 'user', content: userMessage });

  const completion = await client.chat.completions.create({
    model: 'gpt-4o',
    messages,
  });

  const assistantMessage = completion.choices[0].message;
  messages.push(assistantMessage);

  return assistantMessage.content || '';
}

await chat('Hello!');
await chat('What did I just say?');
```

---

## Responses API

The newer Responses API provides a simpler interface:

```typescript
const response = await client.responses.create({
  model: 'gpt-4o',
  instructions: 'You are a helpful coding assistant.',
  input: 'Write a function to reverse a string',
});

console.log(response.output_text);
```

### Responses Parameters

```typescript
interface ResponseCreateParams {
  model: string;                       // Model ID
  input: string;                       // User input
  instructions?: string;               // System instructions
  tools?: Tool[];                      // Available tools
  temperature?: number;                // Sampling temperature
  max_output_tokens?: number;          // Max output tokens
  stream?: boolean;                    // Enable streaming
}
```

---

## Streaming

### Basic Streaming

```typescript
const stream = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Write a poem' }],
  stream: true,
});

for await (const chunk of stream) {
  const content = chunk.choices[0]?.delta?.content;
  if (content) {
    process.stdout.write(content);
  }
}
```

### Stream with Usage

```typescript
const stream = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Hello' }],
  stream: true,
  stream_options: { include_usage: true },
});

for await (const chunk of stream) {
  if (chunk.usage) {
    console.log('Usage:', chunk.usage);
  }
}
```

### Streaming with Tools

```typescript
const stream = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'What is the weather?' }],
  tools: [weatherTool],
  stream: true,
});

let toolCall = { id: '', name: '', arguments: '' };

for await (const chunk of stream) {
  const delta = chunk.choices[0]?.delta;

  if (delta?.tool_calls) {
    const tc = delta.tool_calls[0];
    if (tc.id) toolCall.id = tc.id;
    if (tc.function?.name) toolCall.name = tc.function.name;
    if (tc.function?.arguments) toolCall.arguments += tc.function.arguments;
  }
}

if (toolCall.name) {
  const args = JSON.parse(toolCall.arguments);
  // Execute tool...
}
```

### Responses API Streaming

```typescript
const stream = await client.responses.create({
  model: 'gpt-4o',
  input: 'Write a story',
  stream: true,
});

for await (const event of stream) {
  console.log(event);
}
```

---

## Function Calling / Tools

### Defining Tools

```typescript
const tools: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Get the current weather for a location',
      parameters: {
        type: 'object',
        properties: {
          location: {
            type: 'string',
            description: 'City name, e.g., "San Francisco, CA"',
          },
          unit: {
            type: 'string',
            enum: ['celsius', 'fahrenheit'],
            description: 'Temperature unit',
          },
        },
        required: ['location'],
        additionalProperties: false,
      },
      strict: true,  // Enable strict mode for reliable parsing
    },
  },
];
```

### Using Tools with Zod

```typescript
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

const WeatherParams = z.object({
  location: z.string().describe('City name'),
  unit: z.enum(['celsius', 'fahrenheit']).optional(),
});

const tools: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Get current weather',
      parameters: zodToJsonSchema(WeatherParams),
      strict: true,
    },
  },
];
```

### Tool Execution Loop

```typescript
async function runWithTools(userMessage: string): Promise<string> {
  const messages: ChatCompletionMessageParam[] = [
    { role: 'user', content: userMessage },
  ];

  while (true) {
    const completion = await client.chat.completions.create({
      model: 'gpt-4o',
      messages,
      tools,
    });

    const message = completion.choices[0].message;
    messages.push(message);

    // Check if model wants to call tools
    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const toolCall of message.tool_calls) {
        const args = JSON.parse(toolCall.function.arguments);
        const result = await executeFunction(toolCall.function.name, args);

        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        });
      }
    } else {
      // No more tool calls, return final response
      return message.content || '';
    }
  }
}

async function executeFunction(name: string, args: any): Promise<any> {
  switch (name) {
    case 'get_weather':
      return { temperature: 72, condition: 'sunny' };
    default:
      throw new Error(`Unknown function: ${name}`);
  }
}
```

### Tool Choice Options

```typescript
// Let model decide (default)
tool_choice: 'auto'

// Force a specific tool
tool_choice: { type: 'function', function: { name: 'get_weather' } }

// Require any tool
tool_choice: 'required'

// Disable tools
tool_choice: 'none'
```

### Parallel Tool Calls

```typescript
const completion = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [
    { role: 'user', content: 'What is the weather in NYC and LA?' },
  ],
  tools,
  parallel_tool_calls: true,  // Allow parallel calls (default: true)
});

// message.tool_calls may contain multiple calls
for (const toolCall of completion.choices[0].message.tool_calls || []) {
  // Execute each tool call
}
```

---

## Embeddings

### Creating Embeddings

```typescript
const embedding = await client.embeddings.create({
  model: 'text-embedding-3-small',
  input: 'The quick brown fox jumps over the lazy dog',
});

console.log(embedding.data[0].embedding);  // Vector array
```

### Batch Embeddings

```typescript
const embeddings = await client.embeddings.create({
  model: 'text-embedding-3-small',
  input: [
    'First document',
    'Second document',
    'Third document',
  ],
  dimensions: 256,  // Optional: reduce dimensions
});

for (const item of embeddings.data) {
  console.log(`Index ${item.index}:`, item.embedding.length, 'dimensions');
}
```

### Embedding Parameters

```typescript
interface EmbeddingCreateParams {
  model: string;                       // Model ID
  input: string | string[];            // Text to embed
  encoding_format?: 'float' | 'base64';  // Output format
  dimensions?: number;                 // Output dimensions (model-dependent)
  user?: string;                       // End-user identifier
}
```

---

## Images

### Image Generation

```typescript
const image = await client.images.generate({
  model: 'dall-e-3',
  prompt: 'A white siamese cat',
  n: 1,
  size: '1024x1024',
  quality: 'hd',
  response_format: 'url',
});

console.log(image.data[0].url);
```

### Image Parameters

```typescript
interface ImageGenerateParams {
  prompt: string;                      // Image description
  model?: string;                      // 'dall-e-2' or 'dall-e-3'
  n?: number;                          // Number of images (1-10)
  size?: '256x256' | '512x512' | '1024x1024' | '1792x1024' | '1024x1792';
  quality?: 'standard' | 'hd';         // Quality level (dall-e-3)
  style?: 'vivid' | 'natural';         // Style (dall-e-3)
  response_format?: 'url' | 'b64_json';
  user?: string;
}
```

### Image Editing

```typescript
import fs from 'fs';

const image = await client.images.edit({
  model: 'dall-e-2',
  image: fs.createReadStream('image.png'),
  mask: fs.createReadStream('mask.png'),
  prompt: 'Add a hat to the person',
  size: '1024x1024',
});
```

### Image Variations

```typescript
const variations = await client.images.createVariation({
  model: 'dall-e-2',
  image: fs.createReadStream('image.png'),
  n: 3,
  size: '1024x1024',
});
```

---

## Audio

### Speech-to-Text (Transcription)

```typescript
import fs from 'fs';

const transcription = await client.audio.transcriptions.create({
  model: 'whisper-1',
  file: fs.createReadStream('audio.mp3'),
  language: 'en',
  response_format: 'text',
});

console.log(transcription);
```

### Translation

```typescript
const translation = await client.audio.translations.create({
  model: 'whisper-1',
  file: fs.createReadStream('german_audio.mp3'),
});

console.log(translation.text);  // English translation
```

### Text-to-Speech

```typescript
const mp3 = await client.audio.speech.create({
  model: 'tts-1',
  voice: 'alloy',  // alloy, echo, fable, onyx, nova, shimmer
  input: 'Hello, this is a test.',
  speed: 1.0,
});

// Save to file
const buffer = Buffer.from(await mp3.arrayBuffer());
fs.writeFileSync('speech.mp3', buffer);
```

---

## Files and Uploads

### Uploading Files

```typescript
import fs from 'fs';

const file = await client.files.create({
  file: fs.createReadStream('data.jsonl'),
  purpose: 'fine-tune',  // 'fine-tune', 'assistants', 'batch'
});

console.log(file.id);
```

### Using toFile Helper

```typescript
import { toFile } from 'openai';

// From Buffer
const file = await client.files.create({
  file: await toFile(Buffer.from('data'), 'file.txt'),
  purpose: 'assistants',
});

// From fetch Response
const response = await fetch('https://example.com/file.pdf');
const file = await client.files.create({
  file: await toFile(response, 'document.pdf'),
  purpose: 'assistants',
});
```

### File Operations

```typescript
// List files
const files = await client.files.list();

// Retrieve file
const file = await client.files.retrieve('file-xxx');

// Download content
const content = await client.files.content('file-xxx');

// Delete file
await client.files.del('file-xxx');
```

---

## Assistants API

### Creating an Assistant

```typescript
const assistant = await client.beta.assistants.create({
  name: 'Math Tutor',
  instructions: 'You are a helpful math tutor.',
  model: 'gpt-4o',
  tools: [
    { type: 'code_interpreter' },
    { type: 'file_search' },
  ],
});
```

### Threads and Messages

```typescript
// Create thread
const thread = await client.beta.threads.create();

// Add message
await client.beta.threads.messages.create(thread.id, {
  role: 'user',
  content: 'Solve x^2 + 5x + 6 = 0',
});

// Run assistant
const run = await client.beta.threads.runs.create(thread.id, {
  assistant_id: assistant.id,
});

// Poll for completion
let runStatus = await client.beta.threads.runs.retrieve(thread.id, run.id);
while (runStatus.status !== 'completed') {
  await new Promise(r => setTimeout(r, 1000));
  runStatus = await client.beta.threads.runs.retrieve(thread.id, run.id);
}

// Get messages
const messages = await client.beta.threads.messages.list(thread.id);
console.log(messages.data[0].content);
```

### Streaming Runs

```typescript
const stream = client.beta.threads.runs.stream(thread.id, {
  assistant_id: assistant.id,
});

for await (const event of stream) {
  if (event.event === 'thread.message.delta') {
    const delta = event.data.delta.content?.[0];
    if (delta?.type === 'text') {
      process.stdout.write(delta.text.value);
    }
  }
}
```

---

## Realtime API

WebSocket-based real-time conversations:

```typescript
import { OpenAIRealtimeWebSocket } from 'openai/realtime/websocket';

const rt = new OpenAIRealtimeWebSocket({
  model: 'gpt-4o-realtime-preview',
});

await rt.connect();

// Send text
rt.send({
  type: 'conversation.item.create',
  item: {
    type: 'message',
    role: 'user',
    content: [{ type: 'input_text', text: 'Hello!' }],
  },
});

rt.send({ type: 'response.create' });

// Handle events
rt.on('response.text.delta', (event) => {
  process.stdout.write(event.delta);
});

rt.on('response.done', () => {
  console.log('\n--- Response complete ---');
});

// Cleanup
rt.close();
```

---

## Error Handling

### Error Types

```typescript
import OpenAI, {
  APIError,
  APIConnectionError,
  RateLimitError,
  AuthenticationError,
  BadRequestError,
  NotFoundError,
  PermissionDeniedError,
  UnprocessableEntityError,
  InternalServerError,
} from 'openai';

try {
  await client.chat.completions.create({ /* ... */ });
} catch (error) {
  if (error instanceof RateLimitError) {
    console.log('Rate limited, retry after:', error.headers?.['retry-after']);
  } else if (error instanceof AuthenticationError) {
    console.log('Invalid API key');
  } else if (error instanceof BadRequestError) {
    console.log('Bad request:', error.message);
  } else if (error instanceof APIConnectionError) {
    console.log('Connection failed');
  } else if (error instanceof APIError) {
    console.log('API error:', error.status, error.message);
  }
}
```

### Error Properties

```typescript
interface APIError {
  status: number;                      // HTTP status code
  message: string;                     // Error message
  code?: string;                       // Error code
  param?: string;                      // Problematic parameter
  type?: string;                       // Error type
  headers?: Headers;                   // Response headers
}
```

### Request IDs

```typescript
// From response
const completion = await client.chat.completions.create({ /* ... */ });
console.log('Request ID:', completion._request_id);

// With response headers
const { data, response } = await client.chat.completions.create({ /* ... */ })
  .withResponse();
console.log('Request ID:', response.headers.get('x-request-id'));
```

### Retries and Timeouts

```typescript
// Global configuration
const client = new OpenAI({
  maxRetries: 3,
  timeout: 60000,  // 60 seconds
});

// Per-request override
const completion = await client.chat.completions.create(
  { model: 'gpt-4o', messages: [] },
  {
    maxRetries: 5,
    timeout: 120000,
  }
);
```

---

## OpenAI-Compatible Providers

Many providers offer OpenAI-compatible APIs:

### Custom Base URL

```typescript
// Azure OpenAI
import { AzureOpenAI } from 'openai';

const client = new AzureOpenAI({
  apiKey: process.env.AZURE_OPENAI_API_KEY,
  apiVersion: '2024-02-01',
  endpoint: 'https://your-resource.openai.azure.com',
});

// Other providers
const client = new OpenAI({
  apiKey: process.env.PROVIDER_API_KEY,
  baseURL: 'https://api.provider.com/v1',
});
```

### Common Compatible Providers

```typescript
// Ollama (local)
const client = new OpenAI({
  baseURL: 'http://localhost:11434/v1',
  apiKey: 'ollama',  // Required but not used
});

// Groq
const client = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});

// Together AI
const client = new OpenAI({
  apiKey: process.env.TOGETHER_API_KEY,
  baseURL: 'https://api.together.xyz/v1',
});

// Anthropic (via OpenAI-compatible wrapper)
const client = new OpenAI({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: 'https://api.anthropic.com/v1',
  defaultHeaders: {
    'anthropic-version': '2023-06-01',
  },
});
```

### Generic Compatible Interface

```typescript
interface OpenAICompatibleConfig {
  apiKey: string;
  baseURL: string;
  defaultHeaders?: Record<string, string>;
}

function createClient(config: OpenAICompatibleConfig): OpenAI {
  return new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    defaultHeaders: config.defaultHeaders,
  });
}

// Usage
const client = createClient({
  apiKey: process.env.API_KEY!,
  baseURL: process.env.BASE_URL!,
});
```

---

## Best Practices

### Type-Safe Function Calling

```typescript
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

// Define schemas
const schemas = {
  getWeather: z.object({
    location: z.string(),
    unit: z.enum(['celsius', 'fahrenheit']).optional(),
  }),
  searchWeb: z.object({
    query: z.string(),
    limit: z.number().int().min(1).max(10).optional(),
  }),
};

type FunctionName = keyof typeof schemas;

// Generate tools from schemas
const tools = Object.entries(schemas).map(([name, schema]) => ({
  type: 'function' as const,
  function: {
    name,
    parameters: zodToJsonSchema(schema),
    strict: true,
  },
}));

// Type-safe execution
async function executeTool<T extends FunctionName>(
  name: T,
  args: z.infer<typeof schemas[T]>
): Promise<any> {
  // Validate with Zod
  const validated = schemas[name].parse(args);

  switch (name) {
    case 'getWeather':
      return await fetchWeather(validated as z.infer<typeof schemas.getWeather>);
    case 'searchWeb':
      return await searchWeb(validated as z.infer<typeof schemas.searchWeb>);
  }
}
```

### Streaming Response Handler

```typescript
interface StreamCallbacks {
  onContent?: (content: string) => void;
  onToolCall?: (toolCall: { name: string; arguments: string }) => void;
  onComplete?: (fullContent: string) => void;
  onError?: (error: Error) => void;
}

async function streamCompletion(
  params: ChatCompletionCreateParams,
  callbacks: StreamCallbacks
): Promise<void> {
  try {
    const stream = await client.chat.completions.create({
      ...params,
      stream: true,
    });

    let fullContent = '';
    const toolCalls: Map<number, { name: string; arguments: string }> = new Map();

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;

      if (delta?.content) {
        fullContent += delta.content;
        callbacks.onContent?.(delta.content);
      }

      if (delta?.tool_calls) {
        for (const tc of delta.tool_calls) {
          const existing = toolCalls.get(tc.index) || { name: '', arguments: '' };
          if (tc.function?.name) existing.name = tc.function.name;
          if (tc.function?.arguments) existing.arguments += tc.function.arguments;
          toolCalls.set(tc.index, existing);
        }
      }
    }

    for (const [, toolCall] of toolCalls) {
      callbacks.onToolCall?.(toolCall);
    }

    callbacks.onComplete?.(fullContent);
  } catch (error) {
    callbacks.onError?.(error as Error);
  }
}
```

### Rate Limit Handling

```typescript
async function withRateLimitRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof RateLimitError) {
        const retryAfter = parseInt(
          error.headers?.get('retry-after') || '60',
          10
        );
        console.log(`Rate limited. Retrying in ${retryAfter}s...`);
        await new Promise(r => setTimeout(r, retryAfter * 1000));
      } else {
        throw error;
      }
    }
  }
  throw new Error('Max retries exceeded');
}

// Usage
const completion = await withRateLimitRetry(() =>
  client.chat.completions.create({
    model: 'gpt-4o',
    messages: [{ role: 'user', content: 'Hello' }],
  })
);
```

### Token Counting (Approximate)

```typescript
// Simple approximation (4 chars ≈ 1 token for English)
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

// For accurate counting, use tiktoken
import { encoding_for_model } from 'tiktoken';

function countTokens(text: string, model: string): number {
  const encoder = encoding_for_model(model as any);
  const tokens = encoder.encode(text);
  encoder.free();
  return tokens.length;
}
```

---

## Resources

- [OpenAI TypeScript SDK](https://github.com/openai/openai-node)
- [OpenAI API Reference](https://platform.openai.com/docs/api-reference)
- [npm Package](https://www.npmjs.com/package/openai)
- [OpenAI Agents SDK](https://openai.github.io/openai-agents-js/)
- [Azure OpenAI](https://learn.microsoft.com/en-us/javascript/api/overview/azure/openai-readme)
