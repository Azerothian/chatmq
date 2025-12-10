import { describe, it, expect, beforeEach } from 'vitest';

import { createLogger, type LogEntry, type Logger } from './logger.js';

describe('Logger', () => {
  let capturedLogs: LogEntry[] = [];
  let logger: Logger;

  beforeEach(() => {
    capturedLogs = [];
    logger = createLogger('test-service', {
      output: (entry) => capturedLogs.push(entry),
    });
  });

  describe('createLogger', () => {
    it('should create a logger with the specified service', () => {
      logger.info('test message');

      expect(capturedLogs).toHaveLength(1);
      expect(capturedLogs[0].context.service).toBe('test-service');
    });

    it('should respect default log level (info)', () => {
      logger.debug('debug message');
      logger.info('info message');

      expect(capturedLogs).toHaveLength(1);
      expect(capturedLogs[0].message).toBe('info message');
    });

    it('should respect custom log level', () => {
      const debugLogger = createLogger('test-service', {
        minLevel: 'debug',
        output: (entry) => capturedLogs.push(entry),
      });

      debugLogger.debug('debug message');
      debugLogger.info('info message');

      expect(capturedLogs).toHaveLength(2);
      expect(capturedLogs[0].message).toBe('debug message');
      expect(capturedLogs[1].message).toBe('info message');
    });
  });

  describe('log levels', () => {
    it('should log error messages', () => {
      const error = new Error('Test error');
      logger.error('error occurred', error);

      expect(capturedLogs).toHaveLength(1);
      expect(capturedLogs[0].level).toBe('error');
      expect(capturedLogs[0].message).toBe('error occurred');
      expect(capturedLogs[0].error?.message).toBe('Test error');
      expect(capturedLogs[0].error?.stack).toBeDefined();
    });

    it('should log warn messages', () => {
      logger.warn('warning message');

      expect(capturedLogs).toHaveLength(1);
      expect(capturedLogs[0].level).toBe('warn');
      expect(capturedLogs[0].message).toBe('warning message');
    });

    it('should log info messages', () => {
      logger.info('info message');

      expect(capturedLogs).toHaveLength(1);
      expect(capturedLogs[0].level).toBe('info');
      expect(capturedLogs[0].message).toBe('info message');
    });

    it('should not log debug messages by default', () => {
      logger.debug('debug message');

      expect(capturedLogs).toHaveLength(0);
    });
  });

  describe('log output format', () => {
    it('should output valid JSON with required fields', () => {
      logger.info('test message');

      const log = capturedLogs[0];
      expect(log).toHaveProperty('timestamp');
      expect(log).toHaveProperty('level');
      expect(log).toHaveProperty('message');
      expect(log).toHaveProperty('context');
      expect(log.context).toHaveProperty('service');
    });

    it('should include ISO 8601 timestamp', () => {
      logger.info('test message');

      const timestamp = capturedLogs[0].timestamp;
      expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });
  });

  describe('correlation ID support', () => {
    it('should include correlation ID when provided', () => {
      logger.info('test message', { correlationId: 'abc-123' });

      expect(capturedLogs[0].context.correlationId).toBe('abc-123');
    });

    it('should propagate correlation ID through child loggers', () => {
      const childLogger = logger.child({ correlationId: 'abc-123' });
      childLogger.info('child message');

      expect(capturedLogs[0].context.correlationId).toBe('abc-123');
    });
  });

  describe('user context support', () => {
    it('should include userId when provided', () => {
      logger.info('test message', { userId: 'user-123' });

      expect(capturedLogs[0].context.userId).toBe('user-123');
    });

    it('should propagate userId through child loggers', () => {
      const childLogger = logger.child({ userId: 'user-123' });
      childLogger.info('child message');

      expect(capturedLogs[0].context.userId).toBe('user-123');
    });
  });

  describe('child loggers', () => {
    it('should create child logger with merged context', () => {
      const childLogger = logger.child({ userId: 'user-123' });
      childLogger.info('test message', { correlationId: 'abc-123' });

      expect(capturedLogs[0].context.service).toBe('test-service');
      expect(capturedLogs[0].context.userId).toBe('user-123');
      expect(capturedLogs[0].context.correlationId).toBe('abc-123');
    });

    it('should inherit log level from parent', () => {
      const childLogger = logger.child({ userId: 'user-123' });
      childLogger.debug('debug message');
      childLogger.info('info message');

      expect(capturedLogs).toHaveLength(1);
      expect(capturedLogs[0].message).toBe('info message');
    });

    it('should allow overriding parent context', () => {
      const childLogger = logger.child({ userId: 'user-123' });
      childLogger.info('test message', { userId: 'user-456' });

      expect(capturedLogs[0].context.userId).toBe('user-456');
    });
  });

  describe('additional metadata', () => {
    it('should include additional metadata in log output', () => {
      logger.info('test message', { customField: 'customValue' });

      expect(capturedLogs[0].context.customField).toBe('customValue');
    });

    it('should support nested metadata objects', () => {
      logger.info('test message', { nested: { field: 'value' } });

      expect(capturedLogs[0].context.nested).toEqual({ field: 'value' });
    });
  });

  describe('error handling', () => {
    it('should capture error details in error logs', () => {
      const error = new Error('Test error');
      logger.error('error occurred', error);

      expect(capturedLogs[0].error).toEqual({
        message: 'Test error',
        stack: error.stack,
        code: undefined,
      });
    });

    it('should capture error code if present', () => {
      const error = Object.assign(new Error('Test error'), { code: 'TEST_ERROR' });
      logger.error('error occurred', error);

      expect(capturedLogs[0].error?.code).toBe('TEST_ERROR');
    });

    it('should handle error logs without error object', () => {
      logger.error('error occurred');

      expect(capturedLogs[0].error).toBeUndefined();
    });
  });

  describe('log level filtering', () => {
    it('should filter logs below minimum level', () => {
      const warnLogger = createLogger('test-service', {
        minLevel: 'warn',
        output: (entry) => capturedLogs.push(entry),
      });

      warnLogger.debug('debug message');
      warnLogger.info('info message');
      warnLogger.warn('warn message');
      warnLogger.error('error message');

      expect(capturedLogs).toHaveLength(2);
      expect(capturedLogs[0].level).toBe('warn');
      expect(capturedLogs[1].level).toBe('error');
    });

    it('should log all levels when set to debug', () => {
      const debugLogger = createLogger('test-service', {
        minLevel: 'debug',
        output: (entry) => capturedLogs.push(entry),
      });

      debugLogger.debug('debug message');
      debugLogger.info('info message');
      debugLogger.warn('warn message');
      debugLogger.error('error message');

      expect(capturedLogs).toHaveLength(4);
    });
  });
});
