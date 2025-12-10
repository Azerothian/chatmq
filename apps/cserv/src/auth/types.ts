// Auth configuration and types

export interface JWTConfig {
  jwksUri: string; // Keycloak JWKS endpoint
  issuer: string; // Expected issuer
  audience?: string; // Expected audience (optional)
  cacheTTL: number; // JWKS cache duration in seconds
}

export interface JWTPayload {
  sub: string; // Subject (user ID)
  email?: string;
  email_verified?: boolean;
  realm_access?: {
    roles: string[];
  };
  resource_access?: Record<string, { roles: string[] }>;
  permissions?: string[];
  iss: string; // Issuer
  aud?: string | string[]; // Audience
  exp: number; // Expiration time
  iat: number; // Issued at
}

export interface UserContextWithAnonymous {
  userId: string;
  email?: string;
  roles: string[];
  permissions: string[];
  anonymous: boolean;
}
