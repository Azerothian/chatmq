// Keycloak synchronization logic

import type { FunctionRegistration } from "@chatmq/shared";

import type { ClientScope, KeycloakAdminClient } from "./keycloak-client.js";

export interface SyncConfig {
  enabled: boolean; // Enable/disable sync
  syncOnRegistration: boolean; // Sync when client registers
  cleanupOrphaned: boolean; // Remove unused scopes
  scopePrefix: string; // Prefix for ChatMQ scopes
}

export interface SyncResult {
  created: string[];
  deleted: string[];
  skipped: string[];
  errors: Array<{ permission: string; error: string }>;
}

export class KeycloakSync {
  private adminClient: KeycloakAdminClient;
  private config: SyncConfig;

  constructor(adminClient: KeycloakAdminClient, config: SyncConfig) {
    this.adminClient = adminClient;
    this.config = config;
  }

  /**
   * Extract unique permissions from function registrations
   */
  extractPermissions(functions: FunctionRegistration[]): Set<string> {
    const permissions = new Set<string>();

    for (const fn of functions) {
      if (fn.permissions) {
        for (const perm of fn.permissions) {
          permissions.add(perm);
        }
      }
    }

    return permissions;
  }

  /**
   * Convert permission to Keycloak scope name
   * Example: "mcp.github.read" -> "chatmq:mcp:github:read"
   */
  permissionToScopeName(permission: string): string {
    return `${this.config.scopePrefix}:${permission.replace(/\./g, ':')}`;
  }

  /**
   * Convert scope name back to permission
   * Example: "chatmq:mcp:github:read" -> "mcp.github.read"
   */
  scopeNameToPermission(scopeName: string): string | null {
    if (!scopeName.startsWith(`${this.config.scopePrefix}:`)) {
      return null;
    }

    const withoutPrefix = scopeName.substring(this.config.scopePrefix.length + 1);
    return withoutPrefix.replace(/:/g, '.');
  }

  /**
   * Sync permissions to Keycloak client scopes
   */
  async syncPermissions(permissions: Set<string>): Promise<SyncResult> {
    if (!this.config.enabled) {
      return {
        created: [],
        deleted: [],
        skipped: [],
        errors: [],
      };
    }

    const result: SyncResult = {
      created: [],
      deleted: [],
      skipped: [],
      errors: [],
    };

    try {
      // Get existing scopes from Keycloak
      const existingScopes = await this.adminClient.getClientScopes();
      const existingScopeNames = new Set(
        existingScopes
          .filter(scope => scope.name.startsWith(`${this.config.scopePrefix}:`))
          .map(scope => scope.name)
      );

      // Create scopes for new permissions
      for (const permission of permissions) {
        const scopeName = this.permissionToScopeName(permission);

        if (existingScopeNames.has(scopeName)) {
          result.skipped.push(permission);
          continue;
        }

        try {
          const scope: ClientScope = {
            name: scopeName,
            description: `ChatMQ permission: ${permission}`,
            protocol: 'openid-connect',
            attributes: {
              'include.in.token.scope': 'true',
              'display.on.consent.screen': 'false',
            },
          };

          await this.adminClient.createClientScope(scope);
          result.created.push(permission);
          console.warn(`[keycloak-sync] Created scope: ${scopeName}`);
        } catch (error) {
          result.errors.push({
            permission,
            error: error instanceof Error ? error.message : String(error),
          });
          console.error(`[keycloak-sync] Failed to create scope ${scopeName}:`, error);
        }
      }

      // Cleanup orphaned scopes if enabled
      if (this.config.cleanupOrphaned) {
        const scopeNamesToKeep = new Set(
          Array.from(permissions).map(p => this.permissionToScopeName(p))
        );

        for (const scope of existingScopes) {
          if (!scope.name.startsWith(`${this.config.scopePrefix}:`)) {
            continue;
          }

          if (!scopeNamesToKeep.has(scope.name)) {
            try {
              if (scope.id) {
                await this.adminClient.deleteClientScope(scope.id);
                const permission = this.scopeNameToPermission(scope.name);
                result.deleted.push(permission || scope.name);
                console.warn(`[keycloak-sync] Deleted orphaned scope: ${scope.name}`);
              }
            } catch (error) {
              const permission = this.scopeNameToPermission(scope.name);
              result.errors.push({
                permission: permission || scope.name,
                error: error instanceof Error ? error.message : String(error),
              });
              console.error(`[keycloak-sync] Failed to delete scope ${scope.name}:`, error);
            }
          }
        }
      }
    } catch (error) {
      console.error('[keycloak-sync] Sync failed:', error);
      result.errors.push({
        permission: '*',
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return result;
  }

  /**
   * Sync permissions from multiple client registrations
   */
  async syncFromRegistrations(registrations: Map<string, FunctionRegistration[]>): Promise<SyncResult> {
    const allPermissions = new Set<string>();

    // Collect all permissions from all clients
    for (const functions of registrations.values()) {
      const permissions = this.extractPermissions(functions);
      for (const perm of permissions) {
        allPermissions.add(perm);
      }
    }

    return this.syncPermissions(allPermissions);
  }

  /**
   * Add scopes to a specific Keycloak client
   */
  async addScopesToClient(clientId: string, permissions: Set<string>): Promise<void> {
    if (!this.config.enabled) {
      return;
    }

    try {
      // Get the client UUID
      const clients = await this.adminClient.getClients();
      const client = clients.find(c => c.clientId === clientId);

      if (!client) {
        throw new Error(`Client ${clientId} not found in Keycloak`);
      }

      // Get existing scopes
      const existingScopes = await this.adminClient.getClientScopes();
      const defaultScopes = await this.adminClient.getClientDefaultScopes(client.id);
      const defaultScopeIds = new Set(defaultScopes.map(s => s.id));

      // Add missing scopes to client
      for (const permission of permissions) {
        const scopeName = this.permissionToScopeName(permission);
        const scope = existingScopes.find(s => s.name === scopeName);

        if (scope && scope.id && !defaultScopeIds.has(scope.id)) {
          try {
            await this.adminClient.addDefaultClientScope(client.id, scope.id);
            console.warn(`[keycloak-sync] Added scope ${scopeName} to client ${clientId}`);
          } catch (error) {
            console.error(`[keycloak-sync] Failed to add scope ${scopeName} to client:`, error);
          }
        }
      }
    } catch (error) {
      console.error('[keycloak-sync] Failed to add scopes to client:', error);
      throw error;
    }
  }
}

/**
 * Create a KeycloakSync instance from environment variables
 */
export async function createKeycloakSyncFromEnv(): Promise<KeycloakSync | null> {
  const baseUrl = process.env.KEYCLOAK_BASE_URL;
  const realm = process.env.KEYCLOAK_REALM;
  const clientId = process.env.KEYCLOAK_ADMIN_CLIENT_ID;
  const clientSecret = process.env.KEYCLOAK_ADMIN_CLIENT_SECRET;

  if (!baseUrl || !realm || !clientId || !clientSecret) {
    console.warn('[keycloak-sync] Keycloak sync disabled: missing configuration');
    return null;
  }

  // Import KeycloakAdminClient - must be imported here to avoid circular dependency
  // when this file is imported by index.ts before keycloak-client.ts is loaded
  const { KeycloakAdminClient } = await import('./keycloak-client.js');

  const adminClient = new KeycloakAdminClient({
    baseUrl,
    realm,
    clientId,
    clientSecret,
  });

  const config: SyncConfig = {
    enabled: process.env.KEYCLOAK_SYNC_ENABLED !== 'false',
    syncOnRegistration: process.env.KEYCLOAK_SYNC_ON_REGISTRATION !== 'false',
    cleanupOrphaned: process.env.KEYCLOAK_CLEANUP_ORPHANED === 'true',
    scopePrefix: process.env.KEYCLOAK_SCOPE_PREFIX || 'chatmq',
  };

  console.warn('[keycloak-sync] Keycloak sync enabled');
  return new KeycloakSync(adminClient, config);
}
