// Tool execution loop for OpenAI chat completions

import type { UserContext } from "@chatmq/shared";
import type { AGClientSocket } from "socketcluster-client";

import type { MCPExecutor } from "../mcp/executor.js";
import type { ToolExecutionContext } from "../mcp/types.js";

import type { OpenAIClient } from "./client.js";
import type { ChatRequest, ChatResponse } from "./types.js";

/**
 * Process chat completion with automatic tool execution loop
 * Continues calling the LLM until no more tool calls are needed
 */
export async function processWithTools(
  openaiClient: OpenAIClient,
  executor: MCPExecutor,
  request: ChatRequest,
  context: {
    userContext: UserContext;
    socket: AGClientSocket;
    correlationId: string;
  }
): Promise<ChatResponse> {
  const messages = [...request.messages];
  let response = await openaiClient.chatCompletion({
    ...request,
    messages,
  });

  // Loop while the LLM wants to call tools
  while (response.choices[0]?.finish_reason === "tool_calls") {
    const toolCalls = response.choices[0].message.tool_calls;

    if (!toolCalls || toolCalls.length === 0) {
      // No tool calls despite finish_reason, exit loop
      break;
    }

    // Create tool execution context
    const executionContext: ToolExecutionContext = {
      userContext: context.userContext,
      socket: context.socket,
      correlationId: context.correlationId,
    };

    // Execute all tool calls
    const toolResults = await executor.executeToolCalls(toolCalls, executionContext);

    // Add assistant message with tool calls to conversation
    messages.push(response.choices[0].message);

    // Add tool results to conversation
    for (const result of toolResults) {
      messages.push({
        role: "tool",
        content: result.content,
        tool_call_id: result.tool_call_id,
        name: result.name,
      });
    }

    // Continue the conversation with tool results
    response = await openaiClient.chatCompletion({
      ...request,
      messages,
    });
  }

  return response;
}

/**
 * Check if a chat response contains tool calls
 */
export function hasToolCalls(response: ChatResponse): boolean {
  return (
    response.choices[0]?.finish_reason === "tool_calls" &&
    (response.choices[0]?.message.tool_calls?.length ?? 0) > 0
  );
}

/**
 * Extract tool calls from a chat response
 */
export function extractToolCalls(response: ChatResponse) {
  return response.choices[0]?.message.tool_calls ?? [];
}
