import type { ChatRequest, ChatResponse, ChatMessage, ToolCall } from "./types.js";

// Stream event types
export interface StreamEvent {
  type: "token" | "tool_call" | "complete" | "error";
  data: unknown;
  timestamp: number;
}

export interface TokenEvent extends StreamEvent {
  type: "token";
  data: {
    content: string;
    index: number;
  };
}

export interface ToolCallEvent extends StreamEvent {
  type: "tool_call";
  data: {
    toolCall: ToolCall;
    index: number;
  };
}

export interface CompleteEvent extends StreamEvent {
  type: "complete";
  data: {
    response: ChatResponse;
    tokensPerSecond: number;
  };
}

export interface ErrorEvent extends StreamEvent {
  type: "error";
  data: {
    message: string;
    code?: string;
  };
}

// Stream options
export interface StreamOptions {
  onToken: (token: string, index: number) => void;
  onToolCall: (toolCall: ToolCall, index: number) => void;
  onComplete: (response: ChatResponse, tokensPerSecond: number) => void;
  onError: (error: Error) => void;
}

// OpenAI streaming chunk types
interface StreamChunkDelta {
  role?: "assistant";
  content?: string;
  tool_calls?: Array<{
    index: number;
    id?: string;
    type?: "function";
    function?: {
      name?: string;
      arguments?: string;
    };
  }>;
}

interface StreamChunkChoice {
  index: number;
  delta: StreamChunkDelta;
  finish_reason: "stop" | "length" | "tool_calls" | "content_filter" | null;
}

interface StreamChunk {
  id: string;
  object: "chat.completion.chunk";
  created: number;
  model: string;
  choices: StreamChunkChoice[];
  system_fingerprint?: string;
}

/**
 * Calculate tokens per second based on token count and duration
 */
export function calculateTokensPerSecond(
  tokenCount: number,
  startTime: number,
  endTime: number
): number {
  const durationSeconds = (endTime - startTime) / 1000;
  if (durationSeconds <= 0) {
    return 0;
  }
  return tokenCount / durationSeconds;
}

/**
 * Parse Server-Sent Events (SSE) data from OpenAI streaming response
 */
function parseSSELine(line: string): StreamChunk | null {
  // Skip empty lines and comments
  if (!line || line.startsWith(":")) {
    return null;
  }

  // Parse SSE format: "data: {json}"
  if (line.startsWith("data: ")) {
    const data = line.slice(6);

    // OpenAI sends "[DONE]" when the stream is complete
    if (data === "[DONE]") {
      return null;
    }

    try {
      return JSON.parse(data) as StreamChunk;
    } catch (error) {
      console.error("[streaming] Failed to parse SSE chunk:", error);
      return null;
    }
  }

  return null;
}

/**
 * Stream chat completion from OpenAI-compatible API
 */
export async function streamChatCompletion(
  request: ChatRequest,
  options: StreamOptions,
  config: {
    baseUrl: string;
    apiKey?: string;
    timeout: number;
  }
): Promise<void> {
  const startTime = Date.now();
  let tokenCount = 0;

  // Ensure streaming is enabled in request
  const streamRequest = { ...request, stream: true };

  const url = new URL("chat/completions", config.baseUrl);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.timeout);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    };

    if (config.apiKey) {
      headers["Authorization"] = `Bearer ${config.apiKey}`;
    }

    const response = await fetch(url.toString(), {
      method: "POST",
      headers,
      body: JSON.stringify(streamRequest),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "Unknown error");
      throw new Error(
        `OpenAI API error: ${response.status} ${response.statusText} - ${errorBody}`
      );
    }

    if (!response.body) {
      throw new Error("Response body is null");
    }

    // Process the SSE stream
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let responseId = "";
    let responseModel = "";
    let responseCreated = 0;
    const messages: Map<number, { role: "assistant"; content: string; tool_calls?: ToolCall[] }> =
      new Map();
    const toolCallsBuffer: Map<
      number,
      Map<number, { id: string; type: "function"; function: { name: string; arguments: string } }>
    > = new Map();

    try {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        // Decode chunk and add to buffer
        buffer += decoder.decode(value, { stream: true });

        // Process complete lines
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const chunk = parseSSELine(line);

          if (!chunk) {
            continue;
          }

          // Store response metadata
          if (!responseId) {
            responseId = chunk.id;
            responseModel = chunk.model;
            responseCreated = chunk.created;
          }

          // Process each choice in the chunk
          for (const choice of chunk.choices) {
            const { index, delta, finish_reason } = choice;

            // Initialize message for this choice if needed
            if (!messages.has(index)) {
              messages.set(index, { role: "assistant", content: "" });
            }

            const message = messages.get(index)!;

            // Handle content delta
            if (delta.content) {
              message.content += delta.content;
              tokenCount++;
              options.onToken(delta.content, index);
            }

            // Handle tool calls delta
            if (delta.tool_calls) {
              for (const toolCallDelta of delta.tool_calls) {
                const tcIndex = toolCallDelta.index;

                // Initialize tool calls buffer for this message if needed
                if (!toolCallsBuffer.has(index)) {
                  toolCallsBuffer.set(index, new Map());
                }

                const messageToolCalls = toolCallsBuffer.get(index)!;

                // Initialize tool call if needed
                if (!messageToolCalls.has(tcIndex)) {
                  if (toolCallDelta.id && toolCallDelta.type) {
                    messageToolCalls.set(tcIndex, {
                      id: toolCallDelta.id,
                      type: toolCallDelta.type,
                      function: { name: "", arguments: "" },
                    });
                  }
                }

                const toolCall = messageToolCalls.get(tcIndex);

                if (toolCall) {
                  // Update function name
                  if (toolCallDelta.function?.name) {
                    toolCall.function.name += toolCallDelta.function.name;
                  }

                  // Update function arguments
                  if (toolCallDelta.function?.arguments) {
                    toolCall.function.arguments += toolCallDelta.function.arguments;
                  }
                }
              }
            }

            // Handle finish
            if (finish_reason) {
              // Convert tool calls buffer to final format
              if (toolCallsBuffer.has(index)) {
                const messageToolCalls = toolCallsBuffer.get(index)!;
                message.tool_calls = Array.from(messageToolCalls.values());

                // Emit tool call events
                for (const toolCall of message.tool_calls) {
                  options.onToolCall(toolCall, index);
                }
              }
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    // Build final response
    const endTime = Date.now();
    const tokensPerSec = calculateTokensPerSecond(tokenCount, startTime, endTime);

    const finalResponse: ChatResponse = {
      id: responseId,
      object: "chat.completion",
      created: responseCreated,
      model: responseModel,
      choices: Array.from(messages.entries()).map(([index, message]) => ({
        index,
        message: message as ChatMessage,
        finish_reason: "stop",
        logprobs: undefined,
      })),
      usage: {
        prompt_tokens: 0, // Not provided in streaming mode
        completion_tokens: tokenCount,
        total_tokens: tokenCount,
      },
    };

    options.onComplete(finalResponse, tokensPerSec);
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error) {
      options.onError(error);
    } else {
      options.onError(new Error(String(error)));
    }
  }
}
