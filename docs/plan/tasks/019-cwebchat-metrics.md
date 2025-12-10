# Task 019: cwebchat Real-Time Metrics

## Overview
Implement real-time metrics display showing queue status, processing statistics, and MCP server availability.

## Dependencies
- Task 016: Socket.io client
- Task 018: Chat interface

## Acceptance Criteria
- [ ] Display message queue count
- [ ] Show tokens per second during streaming
- [ ] Display available MCP servers
- [ ] Live metrics graph
- [ ] Queue position indicator

## Files to Modify/Create

### New Files
- `apps/cwebchat/src/components/metrics/MetricsPanel.tsx`
- `apps/cwebchat/src/components/metrics/QueueStatus.tsx`
- `apps/cwebchat/src/components/metrics/TokensPerSecond.tsx`
- `apps/cwebchat/src/components/metrics/MCPServers.tsx`
- `apps/cwebchat/src/components/metrics/MetricsGraph.tsx`
- `apps/cwebchat/src/hooks/useMetrics.ts`
- `apps/cwebchat/src/hooks/useMCPServers.ts`

### Modified Files
- `apps/cwebchat/src/app/chat/layout.tsx` - Add metrics panel

## Implementation Details

### Metrics Hook
```typescript
// apps/cwebchat/src/hooks/useMetrics.ts
export function useMetrics() {
  const { socket } = useSocket();
  const [metrics, setMetrics] = useState<LLMMetrics | null>(null);

  useEffect(() => {
    if (!socket) return;

    // Subscribe to metrics channel
    const channel = socket.subscribe('metrics');

    (async () => {
      for await (const data of channel) {
        setMetrics(data as LLMMetrics);
      }
    })();

    return () => {
      channel.unsubscribe();
    };
  }, [socket]);

  return metrics;
}

interface LLMMetrics {
  queueDepth: number;
  activeJobs: number;
  tokensPerSecond: number;
  requestLatencyP50: number;
  requestLatencyP99: number;
  errorRate: number;
}
```

### MCP Servers Hook
```typescript
// apps/cwebchat/src/hooks/useMCPServers.ts
export function useMCPServers() {
  const { data, isLoading } = useSocketQuery<MCPServersResponse>(
    ['mcp-servers'],
    'rpc',
    { method: 'discover', params: { tags: ['mcp'] } }
  );

  return {
    servers: data?.functions ?? [],
    isLoading,
  };
}
```

### Metrics Panel
```typescript
// apps/cwebchat/src/components/metrics/MetricsPanel.tsx
export function MetricsPanel() {
  const metrics = useMetrics();

  return (
    <div className="metrics-panel">
      <QueueStatus
        depth={metrics?.queueDepth ?? 0}
        active={metrics?.activeJobs ?? 0}
      />
      <TokensPerSecond value={metrics?.tokensPerSecond ?? 0} />
      <MCPServers />
      <MetricsGraph data={metrics} />
    </div>
  );
}
```

### Queue Status Component
```typescript
// apps/cwebchat/src/components/metrics/QueueStatus.tsx
interface QueueStatusProps {
  depth: number;
  active: number;
}

export function QueueStatus({ depth, active }: QueueStatusProps) {
  return (
    <div className="queue-status">
      <div className="metric">
        <span className="label">Queue</span>
        <span className="value">{depth}</span>
      </div>
      <div className="metric">
        <span className="label">Processing</span>
        <span className="value">{active}</span>
      </div>
    </div>
  );
}
```

### Metrics Graph
```typescript
// apps/cwebchat/src/components/metrics/MetricsGraph.tsx
import { LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';

export function MetricsGraph({ data }: { data: LLMMetrics | null }) {
  const [history, setHistory] = useState<MetricsPoint[]>([]);

  useEffect(() => {
    if (data) {
      setHistory((prev) => [
        ...prev.slice(-60), // Keep last 60 points
        { time: Date.now(), ...data },
      ]);
    }
  }, [data]);

  return (
    <LineChart width={300} height={150} data={history}>
      <XAxis dataKey="time" hide />
      <YAxis />
      <Tooltip />
      <Line type="monotone" dataKey="tokensPerSecond" stroke="#8884d8" />
      <Line type="monotone" dataKey="queueDepth" stroke="#82ca9d" />
    </LineChart>
  );
}
```

### MCP Servers Display
```typescript
// apps/cwebchat/src/components/metrics/MCPServers.tsx
export function MCPServers() {
  const { servers, isLoading } = useMCPServers();

  if (isLoading) return <Skeleton />;

  return (
    <div className="mcp-servers">
      <h4>MCP Servers</h4>
      {servers.map((server) => (
        <div key={server.name} className="server">
          <span className="status online" />
          <span className="name">{server.name}</span>
        </div>
      ))}
    </div>
  );
}
```

## Unit Tests
- [ ] Metrics hook subscribes to channel
- [ ] Queue status displays correctly
- [ ] MCP servers list renders
- [ ] Graph updates with new data
- [ ] Handles null/loading states

**Coverage Target: 80%**

## E2E Tests
- [ ] Metrics display updates in real-time
- [ ] Queue count reflects pending requests
- [ ] MCP servers show availability

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cwebchat
```

## On Completion
Update `docs/progress.md`:
- Mark task 019 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
