// Unit tests for Keycloak sync

import type { FunctionRegistration } from '@chatmq/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ClientScope, KeycloakAdminClient } from './keycloak-client.js';
import { KeycloakSync } from './keycloak-sync.js';

// Mock KeycloakAdminClient
class MockKeycloakAdminClient {
  public scopes: ClientScope[] = [];
  public clients: Array<{ id: string; clientId: string }> = [
    { id: 'test-client-uuid', clientId: 'test-client' },
  ];
  public defaultScopes: Map<string, ClientScope[]> = new Map();

  async getClientScopes(): Promise<ClientScope[]> {
    return [...this.scopes];
  }

  async createClientScope(scope: ClientScope): Promise<void> {
    this.scopes.push({
      ...scope,
      id: `scope-${this.scopes.length}`,
    });
  }

  async deleteClientScope(scopeId: string): Promise<void> {
    this.scopes = this.scopes.filter(s => s.id !== scopeId);
  }

  async getClientScopeByName(name: string): Promise<ClientScope | null> {
    return this.scopes.find(s => s.name === name) || null;
  }

  async getClients(): Promise<Array<{ id: string; clientId: string }>> {
    return [...this.clients];
  }

  async getClientDefaultScopes(clientUuid: string): Promise<ClientScope[]> {
    return this.defaultScopes.get(clientUuid) || [];
  }

  async addDefaultClientScope(clientUuid: string, scopeId: string): Promise<void> {
    const scope = this.scopes.find(s => s.id === scopeId);
    if (!scope) {
      throw new Error(`Scope ${scopeId} not found`);
    }

    const current = this.defaultScopes.get(clientUuid) || [];
    this.defaultScopes.set(clientUuid, [...current, scope]);
  }

  reset(): void {
    this.scopes = [];
    this.defaultScopes.clear();
  }
}

describe('KeycloakSync', () => {
  let mockClient: MockKeycloakAdminClient;
  let keycloakSync: KeycloakSync;

  beforeEach(() => {
    mockClient = new MockKeycloakAdminClient();
    keycloakSync = new KeycloakSync(mockClient as unknown as KeycloakAdminClient, {
      enabled: true,
      syncOnRegistration: true,
      cleanupOrphaned: false,
      scopePrefix: 'chatmq',
    });
  });

  describe('extractPermissions', () => {
    it('should extract unique permissions from function registrations', () => {
      const functions: FunctionRegistration[] = [
        {
          name: 'func1',
          tags: ['test'],
          permissions: ['mcp.github.read', 'mcp.github.write'],
        },
        {
          name: 'func2',
          tags: ['test'],
          permissions: ['mcp.github.read', 'mcp.jira.read'],
        },
        {
          name: 'func3',
          tags: ['test'],
        },
      ];

      const permissions = keycloakSync.extractPermissions(functions);

      expect(permissions.size).toBe(3);
      expect(permissions.has('mcp.github.read')).toBe(true);
      expect(permissions.has('mcp.github.write')).toBe(true);
      expect(permissions.has('mcp.jira.read')).toBe(true);
    });

    it('should handle empty function list', () => {
      const permissions = keycloakSync.extractPermissions([]);
      expect(permissions.size).toBe(0);
    });

    it('should handle functions without permissions', () => {
      const functions: FunctionRegistration[] = [
        { name: 'func1', tags: ['test'] },
        { name: 'func2', tags: ['test'] },
      ];

      const permissions = keycloakSync.extractPermissions(functions);
      expect(permissions.size).toBe(0);
    });
  });

  describe('permissionToScopeName', () => {
    it('should convert permission to scope name', () => {
      expect(keycloakSync.permissionToScopeName('mcp.github.read')).toBe('chatmq:mcp:github:read');
      expect(keycloakSync.permissionToScopeName('admin.users.write')).toBe('chatmq:admin:users:write');
      expect(keycloakSync.permissionToScopeName('simple')).toBe('chatmq:simple');
    });

    it('should use custom scope prefix', () => {
      const customSync = new KeycloakSync(mockClient as unknown as KeycloakAdminClient, {
        enabled: true,
        syncOnRegistration: true,
        cleanupOrphaned: false,
        scopePrefix: 'myapp',
      });

      expect(customSync.permissionToScopeName('test.perm')).toBe('myapp:test:perm');
    });
  });

  describe('scopeNameToPermission', () => {
    it('should convert scope name to permission', () => {
      expect(keycloakSync.scopeNameToPermission('chatmq:mcp:github:read')).toBe('mcp.github.read');
      expect(keycloakSync.scopeNameToPermission('chatmq:admin:users:write')).toBe('admin.users.write');
      expect(keycloakSync.scopeNameToPermission('chatmq:simple')).toBe('simple');
    });

    it('should return null for non-chatmq scopes', () => {
      expect(keycloakSync.scopeNameToPermission('other:scope')).toBe(null);
      expect(keycloakSync.scopeNameToPermission('random-scope')).toBe(null);
    });
  });

  describe('syncPermissions', () => {
    it('should create new scopes for new permissions', async () => {
      const permissions = new Set(['mcp.github.read', 'mcp.github.write']);

      const result = await keycloakSync.syncPermissions(permissions);

      expect(result.created).toHaveLength(2);
      expect(result.created).toContain('mcp.github.read');
      expect(result.created).toContain('mcp.github.write');
      expect(result.skipped).toHaveLength(0);
      expect(result.deleted).toHaveLength(0);
      expect(result.errors).toHaveLength(0);

      expect(mockClient.scopes).toHaveLength(2);
      expect(mockClient.scopes[0]?.name).toBe('chatmq:mcp:github:read');
      expect(mockClient.scopes[1]?.name).toBe('chatmq:mcp:github:write');
    });

    it('should skip existing scopes', async () => {
      // Pre-create a scope
      await mockClient.createClientScope({
        name: 'chatmq:mcp:github:read',
        description: 'ChatMQ permission: mcp.github.read',
        protocol: 'openid-connect',
      });

      const permissions = new Set(['mcp.github.read', 'mcp.github.write']);

      const result = await keycloakSync.syncPermissions(permissions);

      expect(result.created).toHaveLength(1);
      expect(result.created).toContain('mcp.github.write');
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped).toContain('mcp.github.read');
      expect(result.errors).toHaveLength(0);

      expect(mockClient.scopes).toHaveLength(2);
    });

    it('should handle empty permissions', async () => {
      const permissions = new Set<string>();

      const result = await keycloakSync.syncPermissions(permissions);

      expect(result.created).toHaveLength(0);
      expect(result.skipped).toHaveLength(0);
      expect(result.deleted).toHaveLength(0);
      expect(mockClient.scopes).toHaveLength(0);
    });

    it('should not sync when disabled', async () => {
      const disabledSync = new KeycloakSync(mockClient as unknown as KeycloakAdminClient, {
        enabled: false,
        syncOnRegistration: true,
        cleanupOrphaned: false,
        scopePrefix: 'chatmq',
      });

      const permissions = new Set(['mcp.github.read']);

      const result = await disabledSync.syncPermissions(permissions);

      expect(result.created).toHaveLength(0);
      expect(result.skipped).toHaveLength(0);
      expect(mockClient.scopes).toHaveLength(0);
    });

    it('should cleanup orphaned scopes when enabled', async () => {
      const cleanupSync = new KeycloakSync(mockClient as unknown as KeycloakAdminClient, {
        enabled: true,
        syncOnRegistration: true,
        cleanupOrphaned: true,
        scopePrefix: 'chatmq',
      });

      // Pre-create scopes
      await mockClient.createClientScope({
        name: 'chatmq:mcp:github:read',
        description: 'ChatMQ permission',
      });
      await mockClient.createClientScope({
        name: 'chatmq:mcp:jira:read',
        description: 'ChatMQ permission',
      });
      await mockClient.createClientScope({
        name: 'chatmq:orphaned:scope',
        description: 'ChatMQ permission',
      });
      await mockClient.createClientScope({
        name: 'other:scope',
        description: 'Other scope',
      });

      // Only keep github and jira permissions
      const permissions = new Set(['mcp.github.read', 'mcp.jira.read']);

      const result = await cleanupSync.syncPermissions(permissions);

      expect(result.created).toHaveLength(0);
      expect(result.skipped).toHaveLength(2);
      expect(result.deleted).toHaveLength(1);
      expect(result.deleted).toContain('orphaned.scope');

      // Should have 3 scopes: github, jira, and the non-chatmq scope
      expect(mockClient.scopes).toHaveLength(3);
      expect(mockClient.scopes.some(s => s.name === 'chatmq:mcp:github:read')).toBe(true);
      expect(mockClient.scopes.some(s => s.name === 'chatmq:mcp:jira:read')).toBe(true);
      expect(mockClient.scopes.some(s => s.name === 'other:scope')).toBe(true);
      expect(mockClient.scopes.some(s => s.name === 'chatmq:orphaned:scope')).toBe(false);
    });

    it('should handle API errors gracefully', async () => {
      const errorClient = {
        getClientScopes: vi.fn().mockResolvedValue([]),
        createClientScope: vi.fn().mockRejectedValue(new Error('API Error')),
      } as unknown as KeycloakAdminClient;

      const errorSync = new KeycloakSync(errorClient, {
        enabled: true,
        syncOnRegistration: true,
        cleanupOrphaned: false,
        scopePrefix: 'chatmq',
      });

      const permissions = new Set(['mcp.github.read']);

      const result = await errorSync.syncPermissions(permissions);

      expect(result.created).toHaveLength(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]?.permission).toBe('mcp.github.read');
      expect(result.errors[0]?.error).toContain('API Error');
    });
  });

  describe('syncFromRegistrations', () => {
    it('should sync permissions from multiple clients', async () => {
      const registrations = new Map<string, FunctionRegistration[]>();

      registrations.set('client1', [
        {
          name: 'func1',
          tags: ['test'],
          permissions: ['mcp.github.read', 'mcp.github.write'],
        },
        {
          name: 'func2',
          tags: ['test'],
          permissions: ['mcp.jira.read'],
        },
      ]);

      registrations.set('client2', [
        {
          name: 'func3',
          tags: ['test'],
          permissions: ['mcp.github.read', 'mcp.slack.write'],
        },
      ]);

      const result = await keycloakSync.syncFromRegistrations(registrations);

      expect(result.created).toHaveLength(4);
      expect(result.created).toContain('mcp.github.read');
      expect(result.created).toContain('mcp.github.write');
      expect(result.created).toContain('mcp.jira.read');
      expect(result.created).toContain('mcp.slack.write');
    });

    it('should handle empty registrations', async () => {
      const registrations = new Map<string, FunctionRegistration[]>();

      const result = await keycloakSync.syncFromRegistrations(registrations);

      expect(result.created).toHaveLength(0);
      expect(mockClient.scopes).toHaveLength(0);
    });
  });

  describe('addScopesToClient', () => {
    it('should add scopes to a Keycloak client', async () => {
      // Pre-create scopes
      await mockClient.createClientScope({
        name: 'chatmq:mcp:github:read',
        description: 'ChatMQ permission',
      });
      await mockClient.createClientScope({
        name: 'chatmq:mcp:github:write',
        description: 'ChatMQ permission',
      });

      const permissions = new Set(['mcp.github.read', 'mcp.github.write']);

      await keycloakSync.addScopesToClient('test-client', permissions);

      const defaultScopes = await mockClient.getClientDefaultScopes('test-client-uuid');
      expect(defaultScopes).toHaveLength(2);
      expect(defaultScopes.some(s => s.name === 'chatmq:mcp:github:read')).toBe(true);
      expect(defaultScopes.some(s => s.name === 'chatmq:mcp:github:write')).toBe(true);
    });

    it('should not add already assigned scopes', async () => {
      // Pre-create scope
      await mockClient.createClientScope({
        name: 'chatmq:mcp:github:read',
        description: 'ChatMQ permission',
      });

      // Add it to the client's default scopes
      mockClient.defaultScopes.set('test-client-uuid', [
        { id: 'scope-0', name: 'chatmq:mcp:github:read' },
      ]);

      const permissions = new Set(['mcp.github.read']);

      await keycloakSync.addScopesToClient('test-client', permissions);

      // Should still have only 1 scope
      const defaultScopes = await mockClient.getClientDefaultScopes('test-client-uuid');
      expect(defaultScopes).toHaveLength(1);
    });

    it('should throw error if client not found', async () => {
      const permissions = new Set(['mcp.github.read']);

      await expect(keycloakSync.addScopesToClient('non-existent', permissions)).rejects.toThrow(
        'Client non-existent not found'
      );
    });

    it('should not add scopes when disabled', async () => {
      const disabledSync = new KeycloakSync(mockClient as unknown as KeycloakAdminClient, {
        enabled: false,
        syncOnRegistration: true,
        cleanupOrphaned: false,
        scopePrefix: 'chatmq',
      });

      const permissions = new Set(['mcp.github.read']);

      await disabledSync.addScopesToClient('test-client', permissions);

      const defaultScopes = await mockClient.getClientDefaultScopes('test-client-uuid');
      expect(defaultScopes).toHaveLength(0);
    });
  });
});
