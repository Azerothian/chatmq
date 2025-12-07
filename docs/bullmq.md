# BullMQ API Reference for TypeScript Integration

This document provides a comprehensive reference for integrating BullMQ into TypeScript projects. BullMQ is a Redis-based queue system for Node.js that provides robust job processing with features like delayed jobs, retries, priority queues, and parent-child job dependencies.

## Table of Contents

- [Getting Started](#getting-started)
- [Core Concepts](#core-concepts)
- [Queue](#queue)
- [Worker](#worker)
- [Job](#job)
- [Job Options](#job-options)
- [Events](#events)
- [Flows](#flows)
- [Job Schedulers](#job-schedulers)
- [Rate Limiting](#rate-limiting)
- [Metrics](#metrics)
- [Patterns](#patterns)
- [NestJS Integration](#nestjs-integration)
- [Production Deployment](#production-deployment)

---

## Getting Started

### Installation

```bash
npm install bullmq
```

### Basic Setup

```typescript
import { Queue, Worker, Job } from 'bullmq';

// Create a queue
const queue = new Queue('my-queue');

// Add a job
await queue.add('my-job', { foo: 'bar' });

// Create a worker to process jobs
const worker = new Worker('my-queue', async (job: Job) => {
  console.log('Processing job:', job.id, job.data);
  return 'result';
});
```

### Redis Connection

BullMQ uses ioredis for Redis connections. Configure connections when creating instances:

```typescript
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

// Option 1: Connection options
const queue = new Queue('my-queue', {
  connection: {
    host: 'localhost',
    port: 6379,
    password: 'your-password',
  },
});

// Option 2: Shared ioredis instance
const connection = new IORedis();
const queue = new Queue('my-queue', { connection });
const worker = new Worker('my-queue', processor, { connection });
```

### Connection Options

| Option | Description |
|--------|-------------|
| `host` | Redis server hostname (default: `localhost`) |
| `port` | Redis server port (default: `6379`) |
| `password` | Redis authentication password |
| `db` | Redis database index |
| `maxRetriesPerRequest` | Set to `null` for Workers (required) |

**Important**: For Workers, set `maxRetriesPerRequest: null` to enable blocking connections:

```typescript
const worker = new Worker('my-queue', processor, {
  connection: {
    host: 'localhost',
    port: 6379,
    maxRetriesPerRequest: null,
  },
});
```

### Redis Configuration

Configure Redis with:

```
maxmemory-policy=noeviction
```

This prevents Redis from evicting keys, which would cause BullMQ errors.

---

## Core Concepts

### TypeScript Generics

BullMQ supports TypeScript generics for type-safe job data and return values:

```typescript
interface JobData {
  userId: string;
  action: string;
}

interface JobResult {
  success: boolean;
  processedAt: Date;
}

const queue = new Queue<JobData, JobResult>('typed-queue');
const worker = new Worker<JobData, JobResult>('typed-queue', async (job) => {
  // job.data is typed as JobData
  console.log(job.data.userId);

  // Return value is typed as JobResult
  return { success: true, processedAt: new Date() };
});
```

### Job Lifecycle States

Jobs transition through these states:

| State | Description |
|-------|-------------|
| `waiting` | Job is queued, waiting to be processed |
| `delayed` | Job is delayed until a future time |
| `prioritized` | Job is waiting with priority ordering |
| `active` | Job is currently being processed |
| `completed` | Job finished successfully |
| `failed` | Job processing threw an error |
| `waiting-children` | Parent job waiting for children to complete |
| `paused` | Queue is paused |

---

## Queue

The Queue class is used to add jobs and manage queue state.

### Constructor

```typescript
import { Queue } from 'bullmq';

const queue = new Queue(name: string, opts?: QueueOptions);
```

### Queue Options

```typescript
interface QueueOptions {
  connection?: ConnectionOptions;
  prefix?: string;                    // Key prefix (default: 'bull')
  defaultJobOptions?: JobsOptions;    // Default options for all jobs
  settings?: {
    stalledInterval?: number;         // Stalled check interval (ms)
    maxStalledCount?: number;         // Max stall retries before failing
  };
}
```

### Adding Jobs

```typescript
// Basic job
await queue.add('job-name', { key: 'value' });

// With options
await queue.add('job-name', { key: 'value' }, {
  delay: 5000,
  priority: 1,
  attempts: 3,
});

// Bulk add (single queue)
await queue.addBulk([
  { name: 'job-1', data: { foo: 'bar' } },
  { name: 'job-2', data: { baz: 'qux' }, opts: { priority: 1 } },
]);
```

### Queue Methods

| Method | Description |
|--------|-------------|
| `add(name, data, opts?)` | Add a job to the queue |
| `addBulk(jobs)` | Add multiple jobs atomically |
| `pause()` | Pause job processing |
| `resume()` | Resume job processing |
| `close()` | Close the queue connection |
| `drain()` | Remove all waiting jobs |
| `clean(grace, limit?, type?)` | Remove jobs by age |
| `obliterate(opts?)` | Completely remove the queue |
| `getJob(jobId)` | Get a job by ID |
| `getJobs(types, start?, end?, asc?)` | Get jobs by state |
| `getJobCounts(...types)` | Get job counts by state |
| `getRepeatableJobs()` | List repeatable job configurations |
| `removeRepeatable(name, repeat)` | Remove a repeatable job |
| `getRateLimitTtl(maxJobs)` | Check rate limit status |
| `removeRateLimitKey()` | Reset rate limiting |

### Queue Getters

```typescript
// Get job counts
const counts = await queue.getJobCounts('waiting', 'active', 'completed', 'failed');
// Returns: { waiting: 5, active: 2, completed: 100, failed: 3 }

// Get jobs with pagination
const jobs = await queue.getJobs(['completed'], 0, 100, true);

// Get waiting jobs
const waiting = await queue.getWaiting(0, 10);

// Get active jobs
const active = await queue.getActive(0, 10);

// Get delayed jobs
const delayed = await queue.getDelayed(0, 10);

// Get failed jobs
const failed = await queue.getFailed(0, 10);

// Get completed jobs
const completed = await queue.getCompleted(0, 10);
```

### Default Job Options

Apply default options to all jobs:

```typescript
const queue = new Queue('my-queue', {
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});
```

---

## Worker

Workers process jobs from a queue.

### Constructor

```typescript
import { Worker, Job } from 'bullmq';

const worker = new Worker(
  name: string,
  processor: (job: Job, token?: string) => Promise<any>,
  opts?: WorkerOptions
);
```

### Worker Options

```typescript
interface WorkerOptions {
  connection?: ConnectionOptions;
  concurrency?: number;              // Jobs to process in parallel (default: 1)
  limiter?: {
    max: number;                     // Max jobs per duration
    duration: number;                // Duration in ms
  };
  autorun?: boolean;                 // Start processing immediately (default: true)
  lockDuration?: number;             // Job lock time in ms (default: 30000)
  stalledInterval?: number;          // Stalled check interval (default: 30000)
  maxStalledCount?: number;          // Max stalls before failing (default: 1)
  useWorkerThreads?: boolean;        // Use worker threads for sandboxed processors
  settings?: {
    backoffStrategy?: (attemptsMade: number, type?: string, err?: Error, job?: Job) => number;
  };
  metrics?: {
    maxDataPoints: number;           // Metrics data points to retain
  };
}
```

### Basic Worker

```typescript
const worker = new Worker('my-queue', async (job: Job) => {
  // Access job properties
  console.log('Job ID:', job.id);
  console.log('Job Name:', job.name);
  console.log('Job Data:', job.data);
  console.log('Attempt:', job.attemptsMade);

  // Process the job
  const result = await processJob(job.data);

  // Return value is stored in job.returnvalue
  return result;
});
```

### Progress Reporting

```typescript
const worker = new Worker('my-queue', async (job: Job) => {
  const total = 100;

  for (let i = 0; i <= total; i++) {
    await doSomeWork();

    // Report progress (number or object)
    await job.updateProgress(i);
    // or
    await job.updateProgress({ step: i, message: 'Processing...' });
  }

  return 'done';
});
```

### Concurrency

```typescript
// Process up to 5 jobs concurrently
const worker = new Worker('my-queue', processor, {
  concurrency: 5,
});

// Update concurrency at runtime
worker.concurrency = 10;
```

### Sandboxed Processors

For CPU-intensive tasks, use sandboxed processors to prevent blocking:

```typescript
// processor.ts (separate file)
import { SandboxedJob } from 'bullmq';

export default async function (job: SandboxedJob) {
  // CPU-intensive work
  return result;
}

// main.ts
import { Worker } from 'bullmq';
import path from 'path';

const processorFile = path.join(__dirname, 'processor.js');

const worker = new Worker('my-queue', processorFile, {
  useWorkerThreads: true,  // Use worker threads instead of child processes
});
```

### Manual Run Control

```typescript
const worker = new Worker('my-queue', processor, {
  autorun: false,  // Don't start automatically
});

// Start processing when ready
await worker.run();

// Pause processing
await worker.pause();

// Resume processing
worker.resume();
```

### Worker Methods

| Method | Description |
|--------|-------------|
| `run()` | Start processing (when autorun is false) |
| `pause(doNotWaitActive?)` | Pause processing |
| `resume()` | Resume processing |
| `close(force?)` | Gracefully close the worker |
| `rateLimit(duration)` | Manually rate limit |

---

## Job

The Job class represents a job in the queue.

### Job Properties

```typescript
interface Job<DataType, ReturnType, NameType> {
  id: string;                        // Unique job ID
  name: NameType;                    // Job name
  data: DataType;                    // Job payload
  opts: JobsOptions;                 // Job options
  attemptsMade: number;              // Number of attempts made
  returnvalue: ReturnType;           // Return value after completion
  failedReason: string;              // Error message if failed
  stacktrace: string[];              // Error stack traces
  progress: number | object;         // Current progress
  timestamp: number;                 // Creation timestamp
  finishedOn: number;                // Completion timestamp
  processedOn: number;               // Processing start timestamp
  delay: number;                     // Delay in milliseconds
  priority: number;                  // Job priority
  repeatJobKey?: string;             // Key for repeatable jobs
  parent?: { id: string; queueKey: string };  // Parent job reference
}
```

### Job Methods

```typescript
// Update progress
await job.updateProgress(50);
await job.updateProgress({ step: 2, total: 5 });

// Update job data
await job.updateData({ ...job.data, newField: 'value' });

// Change delay (only for delayed jobs)
await job.changeDelay(10000);

// Change priority
await job.changePriority({ priority: 1 });

// Get job state
const state = await job.getState();
// Returns: 'waiting' | 'delayed' | 'active' | 'completed' | 'failed' | 'waiting-children'

// Check if job is in specific state
const isCompleted = await job.isCompleted();
const isFailed = await job.isFailed();
const isDelayed = await job.isDelayed();
const isActive = await job.isActive();
const isWaiting = await job.isWaiting();

// Remove job
await job.remove();

// Retry failed job
await job.retry();

// Move job to failed state
await job.moveToFailed(new Error('reason'), token);

// Move to delayed state
await job.moveToDelayed(Date.now() + 5000, token);

// Wait for children (in flows)
await job.moveToWaitingChildren(token);

// Get child job values (in flows)
const childValues = await job.getChildrenValues();

// Get dependencies
const deps = await job.getDependencies();
const depCounts = await job.getDependenciesCount();

// Promote delayed job to waiting
await job.promote();

// Log messages
await job.log('Processing step 1');
const logs = await queue.getJobLogs(job.id);
```

---

## Job Options

Options that can be passed when adding jobs.

### All Job Options

```typescript
interface JobsOptions {
  // Scheduling
  delay?: number;                    // Delay in milliseconds before processing
  priority?: number;                 // Priority (1-2097152, lower = higher priority)
  lifo?: boolean;                    // Last-in-first-out processing

  // Retry
  attempts?: number;                 // Max attempts (default: 0 = no retry)
  backoff?: BackoffOptions | number; // Retry backoff strategy

  // Identification
  jobId?: string;                    // Custom job ID (must not contain ':')

  // Cleanup
  removeOnComplete?: boolean | number | KeepJobs;  // Remove on success
  removeOnFail?: boolean | number | KeepJobs;      // Remove on failure

  // Repeatable jobs
  repeat?: RepeatOptions;

  // Parent-child
  parent?: {
    id: string;
    queue: string;
  };

  // Timeouts
  timestamp?: number;                // Job creation timestamp
  stackTraceLimit?: number;          // Stack trace lines to keep
}

interface KeepJobs {
  age?: number;                      // Max age in seconds
  count?: number;                    // Max number of jobs to keep
}
```

### Delay Options

```typescript
// Delay by milliseconds
await queue.add('job', data, { delay: 5000 });

// Delay until specific date
const targetDate = new Date('2025-12-25T00:00:00');
const delay = targetDate.getTime() - Date.now();
await queue.add('job', data, { delay });
```

### Priority Options

```typescript
// Lower number = higher priority
await queue.add('high-priority', data, { priority: 1 });
await queue.add('medium-priority', data, { priority: 10 });
await queue.add('low-priority', data, { priority: 100 });

// Jobs without priority get highest priority (processed first)
await queue.add('default', data);

// Get count per priority
const counts = await queue.getCountsPerPriority([1, 10, 100]);
// Returns: { '1': 5, '10': 10, '100': 50 }
```

### Backoff Options

```typescript
interface BackoffOptions {
  type: 'fixed' | 'exponential' | string;  // Backoff type
  delay: number;                           // Base delay in ms
  jitter?: number;                         // Randomization (0-1)
}

// Fixed backoff: same delay between retries
await queue.add('job', data, {
  attempts: 5,
  backoff: {
    type: 'fixed',
    delay: 5000,
  },
});

// Exponential backoff: delay doubles each attempt
// Attempts: 1s, 2s, 4s, 8s, 16s...
await queue.add('job', data, {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 1000,
  },
});

// With jitter to prevent thundering herd
await queue.add('job', data, {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 1000,
    jitter: 0.5,  // 50% randomization
  },
});
```

### Custom Backoff Strategy

```typescript
const worker = new Worker('my-queue', processor, {
  settings: {
    backoffStrategy: (attemptsMade: number, type?: string, err?: Error, job?: Job) => {
      if (type === 'custom') {
        return attemptsMade * 1000;  // Linear backoff
      }
      // Return 0 to move to waiting (retry immediately)
      // Return -1 to move to failed (no more retries)
      return 1000;
    },
  },
});

await queue.add('job', data, {
  attempts: 5,
  backoff: { type: 'custom' },
});
```

### Repeat Options

```typescript
interface RepeatOptions {
  pattern?: string;                  // Cron pattern (with optional seconds)
  every?: number;                    // Repeat every X milliseconds
  limit?: number;                    // Max repetitions
  key?: string;                      // Unique key for this repeatable
  immediately?: boolean;             // Run immediately on first add
  startDate?: Date | string | number;  // When to start
  endDate?: Date | string | number;    // When to stop
  tz?: string;                       // Timezone for cron
}

// Cron pattern (runs at 3:15 AM daily)
await queue.add('daily-job', data, {
  repeat: { pattern: '0 15 3 * * *' },
});

// Every 10 seconds, max 100 times
await queue.add('periodic-job', data, {
  repeat: { every: 10000, limit: 100 },
});

// With timezone
await queue.add('daily-report', data, {
  repeat: {
    pattern: '0 0 9 * * *',  // 9 AM
    tz: 'America/New_York',
  },
});
```

### Removal Options

```typescript
// Remove immediately on complete/fail
await queue.add('job', data, {
  removeOnComplete: true,
  removeOnFail: true,
});

// Keep last N jobs
await queue.add('job', data, {
  removeOnComplete: 100,  // Keep last 100 completed
  removeOnFail: 500,      // Keep last 500 failed
});

// Keep by age and count
await queue.add('job', data, {
  removeOnComplete: {
    age: 3600,   // Keep for 1 hour
    count: 1000, // Keep max 1000
  },
});
```

---

## Events

BullMQ provides events for monitoring queue and worker activity.

### Worker Events

```typescript
worker.on('completed', (job: Job, result: any) => {
  console.log(`Job ${job.id} completed with result:`, result);
});

worker.on('failed', (job: Job | undefined, error: Error, prev: string) => {
  console.log(`Job ${job?.id} failed:`, error.message);
});

worker.on('progress', (job: Job, progress: number | object) => {
  console.log(`Job ${job.id} progress:`, progress);
});

worker.on('active', (job: Job, prev: string) => {
  console.log(`Job ${job.id} started processing`);
});

worker.on('stalled', (jobId: string, prev: string) => {
  console.log(`Job ${jobId} stalled`);
});

worker.on('error', (error: Error) => {
  console.error('Worker error:', error);
});

worker.on('drained', () => {
  console.log('Queue drained, no more jobs');
});

worker.on('closing', () => {
  console.log('Worker is closing');
});

worker.on('closed', () => {
  console.log('Worker closed');
});
```

### Queue Events

```typescript
queue.on('waiting', (job: Job) => {
  console.log(`Job ${job.id} is waiting`);
});

queue.on('error', (error: Error) => {
  console.error('Queue error:', error);
});
```

### QueueEvents Class

For monitoring events across all workers:

```typescript
import { QueueEvents } from 'bullmq';

const queueEvents = new QueueEvents('my-queue', {
  connection: { host: 'localhost', port: 6379 },
});

queueEvents.on('completed', ({ jobId, returnvalue }) => {
  console.log(`Job ${jobId} completed:`, returnvalue);
});

queueEvents.on('failed', ({ jobId, failedReason }) => {
  console.log(`Job ${jobId} failed:`, failedReason);
});

queueEvents.on('progress', ({ jobId, data }) => {
  console.log(`Job ${jobId} progress:`, data);
});

queueEvents.on('waiting', ({ jobId }) => {
  console.log(`Job ${jobId} is waiting`);
});

queueEvents.on('active', ({ jobId, prev }) => {
  console.log(`Job ${jobId} is active`);
});

queueEvents.on('delayed', ({ jobId, delay }) => {
  console.log(`Job ${jobId} delayed by ${delay}ms`);
});

queueEvents.on('stalled', ({ jobId }) => {
  console.log(`Job ${jobId} stalled`);
});

queueEvents.on('removed', ({ jobId }) => {
  console.log(`Job ${jobId} removed`);
});

queueEvents.on('drained', () => {
  console.log('Queue drained');
});

// Always close when done
await queueEvents.close();
```

### Event Stream Options

```typescript
const queue = new Queue('my-queue', {
  streams: {
    events: {
      maxLen: 10000,  // Max events to retain (default: ~10000)
    },
  },
});

// Manually trim events
await queue.trimEvents(100);  // Keep only 100 events
```

---

## Flows

Flows enable parent-child job dependencies where parent jobs wait for children to complete.

### FlowProducer

```typescript
import { FlowProducer, FlowJob } from 'bullmq';

const flowProducer = new FlowProducer({
  connection: { host: 'localhost', port: 6379 },
});

// Define a flow
const flow = await flowProducer.add({
  name: 'parent-job',
  queueName: 'parent-queue',
  data: { parentData: true },
  children: [
    {
      name: 'child-1',
      queueName: 'child-queue',
      data: { task: 'first' },
    },
    {
      name: 'child-2',
      queueName: 'child-queue',
      data: { task: 'second' },
    },
  ],
});

// Access the jobs
console.log('Parent job:', flow.job);
console.log('Child jobs:', flow.children);
```

### FlowJob Interface

```typescript
interface FlowJob {
  name: string;                      // Job name
  queueName: string;                 // Queue name
  data?: any;                        // Job data
  prefix?: string;                   // Key prefix
  opts?: JobsOptions;                // Job options (except parent, repeat)
  children?: FlowJob[];              // Child jobs
}
```

### Sequential Jobs (Chaining)

```typescript
// Jobs execute in sequence: chassis → wheels → engine
const chain = await flowProducer.add({
  name: 'car',
  data: { step: 'engine' },
  queueName: 'assembly',
  children: [
    {
      name: 'car',
      data: { step: 'wheels' },
      queueName: 'assembly',
      children: [
        {
          name: 'car',
          data: { step: 'chassis' },
          queueName: 'assembly',
        },
      ],
    },
  ],
});
```

### Getting Child Results

```typescript
const parentWorker = new Worker('parent-queue', async (job) => {
  // Get all child job return values
  const childValues = await job.getChildrenValues();
  // Returns: { 'queue:jobId': returnValue, ... }

  const total = Object.values(childValues).reduce((sum, val) => sum + val, 0);
  return { total };
});
```

### Bulk Flows (Multiple Queues)

```typescript
// Add jobs to multiple queues atomically
const trees = await flowProducer.addBulk([
  {
    name: 'job-1',
    queueName: 'queue-1',
    data: { foo: 'bar' },
  },
  {
    name: 'job-2',
    queueName: 'queue-2',
    data: { baz: 'qux' },
  },
]);
```

### Flow with Queue Options

```typescript
await flowProducer.add(flowDefinition, {
  queuesOptions: {
    'my-queue': {
      defaultJobOptions: {
        removeOnComplete: true,
      },
    },
  },
});
```

---

## Job Schedulers

Job Schedulers (v5.16.0+) create jobs on a schedule.

### Creating a Scheduler

```typescript
// Create scheduler that runs every second
const firstJob = await queue.upsertJobScheduler('my-scheduler', {
  every: 1000,
});

// Create scheduler with cron pattern
const cronJob = await queue.upsertJobScheduler('daily-scheduler', {
  pattern: '0 0 9 * * *',  // 9 AM daily
  tz: 'America/New_York',
});
```

### Scheduler with Job Template

```typescript
const job = await queue.upsertJobScheduler(
  'report-scheduler',
  {
    pattern: '0 0 * * *',  // Daily at midnight
  },
  {
    name: 'daily-report',
    data: { type: 'full' },
    opts: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 100,
      removeOnFail: 1000,
    },
  }
);
```

### Managing Schedulers

```typescript
// Get all schedulers
const schedulers = await queue.getJobSchedulers();

// Remove a scheduler
await queue.removeJobScheduler('my-scheduler');
```

---

## Rate Limiting

### Worker-Level Rate Limiting

```typescript
const worker = new Worker('my-queue', processor, {
  limiter: {
    max: 10,       // Max jobs
    duration: 1000, // Per 1 second
  },
});
```

### Manual Rate Limiting

Handle external rate limits (e.g., API 429 responses):

```typescript
const worker = new Worker('api-queue', async (job) => {
  const response = await callExternalApi(job.data);

  if (response.status === 429) {
    const retryAfter = response.headers['retry-after'] * 1000;
    await worker.rateLimit(retryAfter);
    throw Worker.RateLimitError();
  }

  return response.data;
}, {
  limiter: { max: 100, duration: 60000 },
});
```

### Rate Limit Utilities

```typescript
// Check if rate limited
const ttl = await queue.getRateLimitTtl();
if (ttl > 0) {
  console.log(`Rate limited for ${ttl}ms`);
}

// Reset rate limit
await queue.removeRateLimitKey();
```

---

## Metrics

### Enabling Metrics

```typescript
import { Worker, MetricsTime } from 'bullmq';

const worker = new Worker('my-queue', processor, {
  metrics: {
    maxDataPoints: MetricsTime.ONE_WEEK * 2,  // ~2 weeks of data
  },
});
```

### MetricsTime Constants

| Constant | Value |
|----------|-------|
| `MetricsTime.ONE_MINUTE` | 1 |
| `MetricsTime.FIVE_MINUTES` | 5 |
| `MetricsTime.FIFTEEN_MINUTES` | 15 |
| `MetricsTime.ONE_HOUR` | 60 |
| `MetricsTime.ONE_DAY` | 1440 |
| `MetricsTime.ONE_WEEK` | 10080 |

### Retrieving Metrics

```typescript
const metrics = await queue.getMetrics('completed', 0, MetricsTime.ONE_WEEK);

console.log(metrics.data);   // Array of per-minute counts
console.log(metrics.count);  // Total since queue started
console.log(metrics.meta);   // Internal metadata
```

---

## Patterns

### Named Processor Pattern

Handle multiple job types in one worker:

```typescript
const worker = new Worker('my-queue', async (job) => {
  switch (job.name) {
    case 'send-email':
      return await sendEmail(job.data);
    case 'generate-report':
      return await generateReport(job.data);
    case 'process-payment':
      return await processPayment(job.data);
    default:
      throw new Error(`Unknown job type: ${job.name}`);
  }
});
```

### Step Jobs Pattern

Break processing into resumable steps:

```typescript
enum Step {
  Initial = 'initial',
  Second = 'second',
  Finish = 'finish',
}

const worker = new Worker('step-queue', async (job, token) => {
  let step = job.data.step || Step.Initial;

  while (step !== Step.Finish) {
    switch (step) {
      case Step.Initial:
        await doInitialWork();
        await job.updateData({ ...job.data, step: Step.Second });
        step = Step.Second;
        break;

      case Step.Second:
        await doSecondWork();
        await job.updateData({ ...job.data, step: Step.Finish });
        step = Step.Finish;
        break;
    }
  }

  return { completed: true };
});
```

### Step Jobs with Delays

```typescript
import { DelayedError } from 'bullmq';

const worker = new Worker('step-queue', async (job, token) => {
  switch (job.data.step) {
    case 'initial':
      await doInitialWork();
      await job.moveToDelayed(Date.now() + 60000, token);  // Wait 1 minute
      await job.updateData({ step: 'second' });
      throw new DelayedError();  // Exit processor, job will resume

    case 'second':
      return await doSecondWork();
  }
});
```

### Deduplication Pattern

Prevent duplicate jobs using custom IDs:

```typescript
// Job ID must be unique per queue
await queue.add('process-user', { userId: '123' }, {
  jobId: `user-${userId}`,  // Will be ignored if already exists
});
```

---

## NestJS Integration

### Installation

```bash
npm install @nestjs/bullmq
```

### Module Configuration

```typescript
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: 'localhost',
        port: 6379,
      },
    }),
    BullModule.registerQueue({
      name: 'my-queue',
    }),
  ],
})
export class AppModule {}
```

### Processor Definition

```typescript
import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';

@Processor('my-queue')
export class MyProcessor extends WorkerHost {
  async process(job: Job<any, any, string>): Promise<any> {
    console.log('Processing job:', job.id);
    return { success: true };
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    console.log(`Job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    console.error(`Job ${job.id} failed:`, error.message);
  }
}
```

### Injecting Queue

```typescript
import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class MyService {
  constructor(@InjectQueue('my-queue') private queue: Queue) {}

  async addJob(data: any) {
    return this.queue.add('job-name', data);
  }
}
```

---

## Production Deployment

### Redis Configuration

```
# Required settings
maxmemory-policy noeviction

# Recommended for persistence
appendonly yes
appendfsync everysec
```

### Connection Resilience

```typescript
import { Queue, Worker } from 'bullmq';

const connectionOptions = {
  host: 'localhost',
  port: 6379,
  retryStrategy: (times: number) => {
    return Math.min(times * 1000, 20000);  // Max 20 seconds
  },
};

// For Queue (producer): fail fast for HTTP endpoints
const queue = new Queue('my-queue', {
  connection: {
    ...connectionOptions,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  },
});

// For Worker: persist through outages
const worker = new Worker('my-queue', processor, {
  connection: {
    ...connectionOptions,
    maxRetriesPerRequest: null,  // Required for workers
    enableOfflineQueue: true,
  },
});
```

### Error Handling

```typescript
// Always attach error handlers
worker.on('error', (err) => {
  console.error('Worker error:', err);
  // Send to error tracking service
});

queue.on('error', (err) => {
  console.error('Queue error:', err);
});
```

### Graceful Shutdown

```typescript
async function gracefulShutdown() {
  console.log('Shutting down...');

  // Stop accepting new jobs
  await worker.pause();

  // Wait for active jobs to complete
  await worker.close();

  // Close queue connection
  await queue.close();

  console.log('Shutdown complete');
  process.exit(0);
}

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
```

### Job Lifecycle Management

```typescript
const queue = new Queue('production-queue', {
  defaultJobOptions: {
    // Keep completed jobs for debugging
    removeOnComplete: {
      age: 24 * 3600,  // 24 hours
      count: 1000,     // Max 1000 jobs
    },
    // Keep failed jobs longer for investigation
    removeOnFail: {
      age: 7 * 24 * 3600,  // 7 days
      count: 5000,
    },
    // Retry configuration
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
  },
});
```

### Stalled Job Configuration

```typescript
const worker = new Worker('my-queue', processor, {
  lockDuration: 30000,      // 30 seconds
  stalledInterval: 30000,   // Check every 30 seconds
  maxStalledCount: 2,       // Fail after 2 stalls
});
```

### Global Exception Handlers

```typescript
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  // Attempt graceful shutdown
  gracefulShutdown().catch(() => process.exit(1));
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection:', reason);
});
```

---

## Resources

- [Official BullMQ Documentation](https://docs.bullmq.io/)
- [BullMQ API Reference](https://api.docs.bullmq.io/)
- [GitHub Repository](https://github.com/taskforcesh/bullmq)
- [NestJS Queues Guide](https://docs.nestjs.com/techniques/queues)
