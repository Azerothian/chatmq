// Keycloak Admin API Client

export interface KeycloakConfig {
  baseUrl: string; // Keycloak server URL
  realm: string; // Target realm
  clientId: string; // Admin client ID
  clientSecret: string; // Admin client secret
}

export interface ClientScope {
  id?: string;
  name: string;
  description?: string;
  protocol?: string;
  attributes?: Record<string, string>;
}

export interface KeycloakTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_expires_in: number;
  token_type: string;
  scope: string;
}

export class KeycloakAdminClient {
  private config: KeycloakConfig;
  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  constructor(config: KeycloakConfig) {
    this.config = config;
  }

  /**
   * Authenticate with Keycloak and obtain access token
   */
  private async authenticate(): Promise<void> {
    const now = Date.now();

    // Reuse existing token if still valid (with 30s buffer)
    if (this.accessToken && this.tokenExpiresAt > now + 30000) {
      return;
    }

    const tokenUrl = `${this.config.baseUrl}/realms/${this.config.realm}/protocol/openid-connect/token`;

    const params = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
    });

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Keycloak authentication failed: ${response.status} ${errorText}`);
    }

    const data = (await response.json()) as KeycloakTokenResponse;
    this.accessToken = data.access_token;
    this.tokenExpiresAt = now + data.expires_in * 1000;
  }

  /**
   * Make authenticated request to Keycloak Admin API
   */
  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    await this.authenticate();

    const url = `${this.config.baseUrl}/admin/realms/${this.config.realm}${path}`;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.accessToken}`,
    };

    if (body) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Keycloak API error: ${method} ${path} - ${response.status} ${errorText}`);
    }

    // For DELETE and POST requests that don't return content
    if (response.status === 204 || response.status === 201) {
      return {} as T;
    }

    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return (await response.json()) as T;
    }

    return {} as T;
  }

  /**
   * Get all client scopes in the realm
   */
  async getClientScopes(): Promise<ClientScope[]> {
    return this.request<ClientScope[]>('GET', '/client-scopes');
  }

  /**
   * Create a new client scope
   */
  async createClientScope(scope: ClientScope): Promise<void> {
    await this.request<void>('POST', '/client-scopes', scope);
  }

  /**
   * Delete a client scope by ID
   */
  async deleteClientScope(scopeId: string): Promise<void> {
    await this.request<void>('DELETE', `/client-scopes/${scopeId}`);
  }

  /**
   * Get client scope by name
   */
  async getClientScopeByName(name: string): Promise<ClientScope | null> {
    const scopes = await this.getClientScopes();
    return scopes.find(scope => scope.name === name) || null;
  }

  /**
   * Get all clients in the realm
   */
  async getClients(): Promise<Array<{ id: string; clientId: string }>> {
    return this.request<Array<{ id: string; clientId: string }>>('GET', '/clients');
  }

  /**
   * Get default client scopes for a client
   */
  async getClientDefaultScopes(clientUuid: string): Promise<ClientScope[]> {
    return this.request<ClientScope[]>('GET', `/clients/${clientUuid}/default-client-scopes`);
  }

  /**
   * Add a default client scope to a client
   */
  async addDefaultClientScope(clientUuid: string, scopeId: string): Promise<void> {
    await this.request<void>('PUT', `/clients/${clientUuid}/default-client-scopes/${scopeId}`);
  }
}
