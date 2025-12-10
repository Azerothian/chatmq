// Unit tests for Keycloak Admin Client

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ClientScope, KeycloakConfig } from './keycloak-client.js';
import { KeycloakAdminClient } from './keycloak-client.js';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('KeycloakAdminClient', () => {
  let client: KeycloakAdminClient;
  let config: KeycloakConfig;

  beforeEach(() => {
    config = {
      baseUrl: 'https://keycloak.example.com',
      realm: 'test-realm',
      clientId: 'admin-client',
      clientSecret: 'secret123',
    };

    client = new KeycloakAdminClient(config);

    // Reset mock
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('authenticate', () => {
    it('should authenticate and obtain access token', async () => {
      // Mock token response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token-123',
          expires_in: 3600,
          refresh_expires_in: 1800,
          token_type: 'Bearer',
          scope: 'profile email',
        }),
      });

      // Mock successful API call
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => [],
      });

      await client.getClientScopes();

      // Verify authentication call
      expect(mockFetch).toHaveBeenCalledWith(
        'https://keycloak.example.com/realms/test-realm/protocol/openid-connect/token',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        })
      );
    });

    it('should reuse valid access token', async () => {
      // Mock token response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token-123',
          expires_in: 3600,
          refresh_expires_in: 1800,
          token_type: 'Bearer',
          scope: 'profile email',
        }),
      });

      // Mock two successful API calls
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => [],
      });

      // Make two API calls
      await client.getClientScopes();
      await client.getClientScopes();

      // Should only authenticate once
      expect(mockFetch).toHaveBeenCalledTimes(3); // 1 auth + 2 API calls
    });

    it('should throw error on authentication failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: async () => 'Invalid credentials',
      });

      await expect(client.getClientScopes()).rejects.toThrow(
        'Keycloak authentication failed: 401 Invalid credentials'
      );
    });
  });

  describe('getClientScopes', () => {
    it('should get all client scopes', async () => {
      const mockScopes: ClientScope[] = [
        { id: 'scope-1', name: 'scope1', description: 'Test scope 1' },
        { id: 'scope-2', name: 'scope2', description: 'Test scope 2' },
      ];

      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock API response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => mockScopes,
      });

      const scopes = await client.getClientScopes();

      expect(scopes).toEqual(mockScopes);
      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://keycloak.example.com/admin/realms/test-realm/client-scopes',
        expect.objectContaining({
          method: 'GET',
          headers: {
            Authorization: 'Bearer test-token',
          },
        })
      );
    });

    it('should handle API errors', async () => {
      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock API error
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => 'Internal Server Error',
      });

      await expect(client.getClientScopes()).rejects.toThrow(
        'Keycloak API error: GET /client-scopes - 500 Internal Server Error'
      );
    });
  });

  describe('createClientScope', () => {
    it('should create a new client scope', async () => {
      const newScope: ClientScope = {
        name: 'new-scope',
        description: 'New test scope',
        protocol: 'openid-connect',
      };

      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock successful creation (201 Created)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: new Map(),
      });

      await client.createClientScope(newScope);

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://keycloak.example.com/admin/realms/test-realm/client-scopes',
        expect.objectContaining({
          method: 'POST',
          headers: {
            Authorization: 'Bearer test-token',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(newScope),
        })
      );
    });
  });

  describe('deleteClientScope', () => {
    it('should delete a client scope', async () => {
      const scopeId = 'scope-123';

      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock successful deletion (204 No Content)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 204,
        headers: new Map(),
      });

      await client.deleteClientScope(scopeId);

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://keycloak.example.com/admin/realms/test-realm/client-scopes/scope-123',
        expect.objectContaining({
          method: 'DELETE',
          headers: {
            Authorization: 'Bearer test-token',
          },
        })
      );
    });
  });

  describe('getClientScopeByName', () => {
    it('should find scope by name', async () => {
      const mockScopes: ClientScope[] = [
        { id: 'scope-1', name: 'scope1', description: 'Test scope 1' },
        { id: 'scope-2', name: 'scope2', description: 'Test scope 2' },
      ];

      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock API response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => mockScopes,
      });

      const scope = await client.getClientScopeByName('scope2');

      expect(scope).toEqual(mockScopes[1]);
    });

    it('should return null if scope not found', async () => {
      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock API response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => [],
      });

      const scope = await client.getClientScopeByName('non-existent');

      expect(scope).toBeNull();
    });
  });

  describe('getClients', () => {
    it('should get all clients', async () => {
      const mockClients = [
        { id: 'client-uuid-1', clientId: 'client1' },
        { id: 'client-uuid-2', clientId: 'client2' },
      ];

      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock API response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => mockClients,
      });

      const clients = await client.getClients();

      expect(clients).toEqual(mockClients);
    });
  });

  describe('addDefaultClientScope', () => {
    it('should add a default client scope to a client', async () => {
      const clientUuid = 'client-uuid-123';
      const scopeId = 'scope-456';

      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock successful addition (204 No Content)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 204,
        headers: new Map(),
      });

      await client.addDefaultClientScope(clientUuid, scopeId);

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://keycloak.example.com/admin/realms/test-realm/clients/client-uuid-123/default-client-scopes/scope-456',
        expect.objectContaining({
          method: 'PUT',
          headers: {
            Authorization: 'Bearer test-token',
          },
        })
      );
    });
  });

  describe('getClientDefaultScopes', () => {
    it('should get default client scopes for a client', async () => {
      const clientUuid = 'client-uuid-123';
      const mockScopes: ClientScope[] = [
        { id: 'scope-1', name: 'scope1' },
        { id: 'scope-2', name: 'scope2' },
      ];

      // Mock authentication
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'test-token',
          expires_in: 3600,
        }),
      });

      // Mock API response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => mockScopes,
      });

      const scopes = await client.getClientDefaultScopes(clientUuid);

      expect(scopes).toEqual(mockScopes);
      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://keycloak.example.com/admin/realms/test-realm/clients/client-uuid-123/default-client-scopes',
        expect.objectContaining({
          method: 'GET',
        })
      );
    });
  });
});
