# cllm

SocketCluster client - LLM processing service with queue management.

## Core Features
- SocketCluster client
- BullMQ to queue messaging and processing
- Prometheus `/metrics` endpoint

## Functions to Register on Server
- `chat.completions` - OpenAI-compatible chat completion (streaming + non-streaming)
- `models.list` - List available LLM models
- `metrics.get` - Retrieve current metrics data

## BullMQ Configuration
- Configurable concurrency limits for parallel processing
- Retry policies with exponential backoff
- Job prioritization support
- Dead letter queue for failed jobs

## Session Management
- Receives and returns session context
- Conversation history tracking
- Context window management

## MCP Tool Execution
- Intercept tool calls from LLM responses
- RBAC check against agent's permissions
- Route tool requests via SocketCluster to MCP servers
- Aggregate tool results back into LLM context

## Prometheus Metrics
- `llm_queue_depth` - Current queue size
- `llm_tokens_per_second` - Processing throughput
- `llm_request_latency` - Response time histogram
- `llm_active_jobs` - Currently processing jobs
- `llm_error_rate` - Failed request ratio

## Error Handling
- Graceful degradation on LLM provider errors
- Retry logic with configurable attempts
- Error propagation to clients with context
