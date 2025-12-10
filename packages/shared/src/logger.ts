// Structured JSON logger with correlation ID support

export interface LogContext {
  correlationId?: string;
  userId?: string;
  service: string;
  [key: string]: unknown;
}

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context: LogContext;
  error?: {
    message: string;
    stack?: string;
    code?: string;
  };
}

export interface Logger {
  error(message: string, error?: Error, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
  child(context: Partial<LogContext>): Logger;
}

class StructuredLogger implements Logger {
  private context: LogContext;
  private minLevel: LogLevel;
  private output: (entry: LogEntry) => void;

  constructor(
    context: LogContext,
    minLevel: LogLevel = 'info',
    output: (entry: LogEntry) => void = (entry) => {
      // eslint-disable-next-line no-console
      console.log(JSON.stringify(entry));
    }
  ) {
    this.context = context;
    this.minLevel = minLevel;
    this.output = output;
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['error', 'warn', 'info', 'debug'];
    const minLevelIndex = levels.indexOf(this.minLevel);
    const currentLevelIndex = levels.indexOf(level);
    return currentLevelIndex <= minLevelIndex;
  }

  private log(
    level: LogLevel,
    message: string,
    error?: Error,
    meta?: Record<string, unknown>
  ): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: {
        ...this.context,
        ...meta,
      },
    };

    if (error) {
      entry.error = {
        message: error.message,
        stack: error.stack,
        code: (error as { code?: string }).code,
      };
    }

    this.output(entry);
  }

  error(message: string, error?: Error, meta?: Record<string, unknown>): void {
    this.log('error', message, error, meta);
  }

  warn(message: string, meta?: Record<string, unknown>): void {
    this.log('warn', message, undefined, meta);
  }

  info(message: string, meta?: Record<string, unknown>): void {
    this.log('info', message, undefined, meta);
  }

  debug(message: string, meta?: Record<string, unknown>): void {
    this.log('debug', message, undefined, meta);
  }

  child(context: Partial<LogContext>): Logger {
    return new StructuredLogger(
      {
        ...this.context,
        ...context,
      },
      this.minLevel,
      this.output
    );
  }
}

export function createLogger(
  service: string,
  options: {
    minLevel?: LogLevel;
    output?: (entry: LogEntry) => void;
  } = {}
): Logger {
  return new StructuredLogger(
    { service },
    options.minLevel || 'info',
    options.output
  );
}
