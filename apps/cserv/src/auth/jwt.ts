// JWT validation using Keycloak JWKS endpoint

import { AuthenticationError } from "@chatmq/shared";
import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";

import type { JWTConfig, JWTPayload, UserContextWithAnonymous } from "./types.js";

let jwksClientInstance: jwksClient.JwksClient | null = null;
let currentConfig: JWTConfig | null = null;

/**
 * Initialize JWT validation with configuration
 */
export function initializeJWT(config: JWTConfig): void {
  currentConfig = config;
  jwksClientInstance = jwksClient({
    jwksUri: config.jwksUri,
    cache: true,
    cacheMaxAge: config.cacheTTL * 1000, // Convert seconds to milliseconds
    rateLimit: true,
    jwksRequestsPerMinute: 10,
  });
}

/**
 * Get the signing key from JWKS
 */
function getKey(header: jwt.JwtHeader, callback: jwt.SigningKeyCallback): void {
  if (!jwksClientInstance) {
    callback(new Error("JWT client not initialized"), undefined);
    return;
  }

  jwksClientInstance.getSigningKey(header.kid, (err, key) => {
    if (err) {
      callback(err, undefined);
      return;
    }
    const signingKey = key?.getPublicKey();
    callback(null, signingKey);
  });
}

/**
 * Validate JWT token and extract user context
 */
export async function validateToken(token: string): Promise<UserContextWithAnonymous> {
  if (!currentConfig) {
    throw new Error("JWT validation not initialized. Call initializeJWT first.");
  }

  return new Promise((resolve, reject) => {
    const options: jwt.VerifyOptions = {
      issuer: currentConfig!.issuer,
      algorithms: ["RS256"],
    };

    // Add audience validation if configured
    if (currentConfig!.audience) {
      options.audience = currentConfig!.audience;
    }

    jwt.verify(token, getKey, options, (err, decoded) => {
      if (err) {
        if (err.name === "TokenExpiredError") {
          reject(new AuthenticationError("Token has expired", { error: err.message }));
        } else if (err.name === "JsonWebTokenError") {
          reject(
            new AuthenticationError("Invalid token signature", { error: err.message })
          );
        } else {
          reject(new AuthenticationError("Token validation failed", { error: err.message }));
        }
        return;
      }

      try {
        const userContext = extractUserContext(decoded as JWTPayload);
        resolve(userContext);
      } catch (extractError) {
        reject(
          new AuthenticationError("Failed to extract user context from token", {
            error: extractError instanceof Error ? extractError.message : String(extractError),
          })
        );
      }
    });
  });
}

/**
 * Extract user context from JWT payload
 */
export function extractUserContext(payload: JWTPayload): UserContextWithAnonymous {
  // Extract user ID from 'sub' claim
  const userId = payload.sub;
  if (!userId) {
    throw new Error("Token missing required 'sub' claim");
  }

  // Extract email if present
  const email = payload.email;

  // Extract roles from realm_access
  const roles: string[] = [];
  if (payload.realm_access?.roles) {
    roles.push(...payload.realm_access.roles);
  }

  // Also check resource_access for additional roles
  if (payload.resource_access) {
    for (const resource of Object.values(payload.resource_access)) {
      if (resource.roles) {
        roles.push(...resource.roles);
      }
    }
  }

  // Extract permissions (custom claim)
  const permissions = payload.permissions || [];

  return {
    userId,
    email,
    roles: [...new Set(roles)], // Remove duplicates
    permissions,
    anonymous: false,
  };
}

/**
 * Create anonymous user context for unauthenticated requests
 */
export function createAnonymousContext(): UserContextWithAnonymous {
  return {
    userId: "anonymous",
    roles: ["anonymous"],
    permissions: [],
    anonymous: true,
  };
}

/**
 * Extract token from authorization header
 */
export function extractTokenFromHeader(authHeader: string | undefined): string | null {
  if (!authHeader) {
    return null;
  }

  // Support both "Bearer <token>" and just "<token>"
  const parts = authHeader.trim().split(/\s+/); // Split by any whitespace
  if (parts.length === 2 && parts[0]!.toLowerCase() === "bearer") {
    const token = parts[1] || null;
    // Ensure token is not empty
    return token && token.length > 0 ? token : null;
  }
  if (parts.length === 1) {
    const token = parts[0] || null;
    // Ensure token is not empty
    return token && token.length > 0 ? token : null;
  }

  return null;
}

/**
 * Validate token or return anonymous context
 */
export async function validateTokenOrAnonymous(
  authHeader: string | undefined
): Promise<UserContextWithAnonymous> {
  const token = extractTokenFromHeader(authHeader);

  if (!token) {
    return createAnonymousContext();
  }

  // If token is provided but invalid, throw error (don't fall back to anonymous)
  return await validateToken(token);
}

/**
 * Reset JWT client (useful for testing)
 */
export function resetJWTClient(): void {
  jwksClientInstance = null;
  currentConfig = null;
}
