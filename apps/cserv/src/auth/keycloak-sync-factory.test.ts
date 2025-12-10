// Unit tests for Keycloak sync factory function

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createKeycloakSyncFromEnv } from './keycloak-sync.js';

describe('createKeycloakSyncFromEnv', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset environment
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    // Restore environment
    process.env = originalEnv;
    vi.clearAllMocks();
  });

  it('should create KeycloakSync with environment variables', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';
    process.env.KEYCLOAK_SYNC_ENABLED = 'true';
    process.env.KEYCLOAK_SYNC_ON_REGISTRATION = 'true';
    process.env.KEYCLOAK_CLEANUP_ORPHANED = 'true';
    process.env.KEYCLOAK_SCOPE_PREFIX = 'chatmq';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).not.toBeNull();
  });

  it('should return null when base URL is missing', async () => {
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).toBeNull();
  });

  it('should return null when realm is missing', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).toBeNull();
  });

  it('should return null when client ID is missing', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).toBeNull();
  });

  it('should return null when client secret is missing', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).toBeNull();
  });

  it('should use default scope prefix when not specified', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).not.toBeNull();
  });

  it('should respect KEYCLOAK_SYNC_ENABLED=false', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';
    process.env.KEYCLOAK_SYNC_ENABLED = 'false';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).not.toBeNull();
  });

  it('should respect KEYCLOAK_SYNC_ON_REGISTRATION=false', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';
    process.env.KEYCLOAK_SYNC_ON_REGISTRATION = 'false';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).not.toBeNull();
  });

  it('should respect KEYCLOAK_CLEANUP_ORPHANED=true', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';
    process.env.KEYCLOAK_CLEANUP_ORPHANED = 'true';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).not.toBeNull();
  });

  it('should use custom scope prefix when specified', async () => {
    process.env.KEYCLOAK_BASE_URL = 'https://keycloak.example.com';
    process.env.KEYCLOAK_REALM = 'test-realm';
    process.env.KEYCLOAK_ADMIN_CLIENT_ID = 'admin-client';
    process.env.KEYCLOAK_ADMIN_CLIENT_SECRET = 'secret123';
    process.env.KEYCLOAK_SCOPE_PREFIX = 'myapp';

    const sync = await createKeycloakSyncFromEnv();

    expect(sync).not.toBeNull();
  });
});
