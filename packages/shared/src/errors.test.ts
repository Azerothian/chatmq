import { describe, it, expect } from 'vitest';

import {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ServiceUnavailableError,
  ConflictError,
  RateLimitError,
  InternalServerError,
} from './errors.js';

describe('Error Classes', () => {
  describe('AppError', () => {
    it('should create an error with all properties', () => {
      const context = { field: 'email', value: 'invalid' };
      const error = new AppError('Test error', 'TEST_ERROR', 400, context);

      expect(error.message).toBe('Test error');
      expect(error.code).toBe('TEST_ERROR');
      expect(error.statusCode).toBe(400);
      expect(error.context).toEqual(context);
      expect(error.name).toBe('AppError');
    });

    it('should create an error without context', () => {
      const error = new AppError('Test error', 'TEST_ERROR', 400);

      expect(error.message).toBe('Test error');
      expect(error.code).toBe('TEST_ERROR');
      expect(error.statusCode).toBe(400);
      expect(error.context).toBeUndefined();
    });

    it('should have a proper stack trace', () => {
      const error = new AppError('Test error', 'TEST_ERROR', 400);

      expect(error.stack).toBeDefined();
      expect(error.stack).toContain('AppError');
    });

    it('should be an instance of Error', () => {
      const error = new AppError('Test error', 'TEST_ERROR', 400);

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(AppError);
    });

    it('should serialize to JSON correctly', () => {
      const context = { field: 'email' };
      const error = new AppError('Test error', 'TEST_ERROR', 400, context);
      const json = error.toJSON();

      expect(json.name).toBe('AppError');
      expect(json.message).toBe('Test error');
      expect(json.code).toBe('TEST_ERROR');
      expect(json.statusCode).toBe(400);
      expect(json.context).toEqual(context);
      expect(json.stack).toBeDefined();
    });
  });

  describe('ValidationError', () => {
    it('should have correct code and status code', () => {
      const error = new ValidationError('Invalid input');

      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Invalid input');
      expect(error.name).toBe('ValidationError');
    });

    it('should support context', () => {
      const context = { field: 'email', constraint: 'format' };
      const error = new ValidationError('Invalid email format', context);

      expect(error.context).toEqual(context);
    });

    it('should be an instance of AppError', () => {
      const error = new ValidationError('Invalid input');

      expect(error).toBeInstanceOf(AppError);
      expect(error).toBeInstanceOf(ValidationError);
    });
  });

  describe('AuthenticationError', () => {
    it('should have correct code and status code', () => {
      const error = new AuthenticationError('Invalid credentials');

      expect(error.code).toBe('AUTHENTICATION_ERROR');
      expect(error.statusCode).toBe(401);
      expect(error.message).toBe('Invalid credentials');
      expect(error.name).toBe('AuthenticationError');
    });

    it('should support context', () => {
      const context = { username: 'test@example.com' };
      const error = new AuthenticationError('Invalid credentials', context);

      expect(error.context).toEqual(context);
    });
  });

  describe('AuthorizationError', () => {
    it('should have correct code and status code', () => {
      const error = new AuthorizationError('Access denied');

      expect(error.code).toBe('AUTHORIZATION_ERROR');
      expect(error.statusCode).toBe(403);
      expect(error.message).toBe('Access denied');
      expect(error.name).toBe('AuthorizationError');
    });

    it('should support context', () => {
      const context = { resource: 'conversations', action: 'delete' };
      const error = new AuthorizationError('Access denied', context);

      expect(error.context).toEqual(context);
    });
  });

  describe('NotFoundError', () => {
    it('should have correct code and status code', () => {
      const error = new NotFoundError('Resource not found');

      expect(error.code).toBe('NOT_FOUND');
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('Resource not found');
      expect(error.name).toBe('NotFoundError');
    });

    it('should support context', () => {
      const context = { resourceType: 'conversation', id: 'conv-123' };
      const error = new NotFoundError('Conversation not found', context);

      expect(error.context).toEqual(context);
    });
  });

  describe('ServiceUnavailableError', () => {
    it('should have correct code and status code', () => {
      const error = new ServiceUnavailableError('Service temporarily unavailable');

      expect(error.code).toBe('SERVICE_UNAVAILABLE');
      expect(error.statusCode).toBe(503);
      expect(error.message).toBe('Service temporarily unavailable');
      expect(error.name).toBe('ServiceUnavailableError');
    });

    it('should support context', () => {
      const context = { service: 'database', retryAfter: 60 };
      const error = new ServiceUnavailableError('Database unavailable', context);

      expect(error.context).toEqual(context);
    });
  });

  describe('ConflictError', () => {
    it('should have correct code and status code', () => {
      const error = new ConflictError('Resource already exists');

      expect(error.code).toBe('CONFLICT');
      expect(error.statusCode).toBe(409);
      expect(error.message).toBe('Resource already exists');
      expect(error.name).toBe('ConflictError');
    });

    it('should support context', () => {
      const context = { field: 'email', value: 'test@example.com' };
      const error = new ConflictError('Email already registered', context);

      expect(error.context).toEqual(context);
    });
  });

  describe('RateLimitError', () => {
    it('should have correct code and status code', () => {
      const error = new RateLimitError('Rate limit exceeded');

      expect(error.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(error.statusCode).toBe(429);
      expect(error.message).toBe('Rate limit exceeded');
      expect(error.name).toBe('RateLimitError');
    });

    it('should support context', () => {
      const context = { limit: 100, window: '1h', retryAfter: 3600 };
      const error = new RateLimitError('Too many requests', context);

      expect(error.context).toEqual(context);
    });
  });

  describe('InternalServerError', () => {
    it('should have correct code and status code', () => {
      const error = new InternalServerError('Internal server error');

      expect(error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(error.statusCode).toBe(500);
      expect(error.message).toBe('Internal server error');
      expect(error.name).toBe('InternalServerError');
    });

    it('should support context', () => {
      const context = { operation: 'database_query', query: 'SELECT ...' };
      const error = new InternalServerError('Query failed', context);

      expect(error.context).toEqual(context);
    });
  });

  describe('Error inheritance', () => {
    it('should maintain instanceof relationships', () => {
      const validationError = new ValidationError('Invalid');
      const authError = new AuthenticationError('Unauthorized');
      const notFoundError = new NotFoundError('Not found');

      expect(validationError).toBeInstanceOf(Error);
      expect(validationError).toBeInstanceOf(AppError);
      expect(validationError).toBeInstanceOf(ValidationError);

      expect(authError).toBeInstanceOf(Error);
      expect(authError).toBeInstanceOf(AppError);
      expect(authError).toBeInstanceOf(AuthenticationError);

      expect(notFoundError).toBeInstanceOf(Error);
      expect(notFoundError).toBeInstanceOf(AppError);
      expect(notFoundError).toBeInstanceOf(NotFoundError);
    });

    it('should have unique names for each error class', () => {
      const errors = [
        new ValidationError('test'),
        new AuthenticationError('test'),
        new AuthorizationError('test'),
        new NotFoundError('test'),
        new ServiceUnavailableError('test'),
        new ConflictError('test'),
        new RateLimitError('test'),
        new InternalServerError('test'),
      ];

      const names = errors.map((e) => e.name);
      const uniqueNames = new Set(names);

      expect(uniqueNames.size).toBe(errors.length);
    });
  });

  describe('Context handling', () => {
    it('should preserve complex context objects', () => {
      const context = {
        user: { id: '123', email: 'test@example.com' },
        request: { method: 'POST', path: '/api/users' },
        metadata: { timestamp: Date.now(), version: '1.0.0' },
      };

      const error = new ValidationError('Complex context test', context);

      expect(error.context).toEqual(context);
    });

    it('should handle undefined context gracefully', () => {
      const error = new ValidationError('No context');

      expect(error.context).toBeUndefined();
    });

    it('should handle empty context object', () => {
      const error = new ValidationError('Empty context', {});

      expect(error.context).toEqual({});
    });
  });
});
