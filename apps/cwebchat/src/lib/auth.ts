import type { AuthOptions, Session, User as NextAuthUser } from "next-auth";
import type { JWT } from "next-auth/jwt";
import KeycloakProvider from "next-auth/providers/keycloak";

// Extend the built-in session and JWT types
declare module "next-auth" {
  interface Session {
    accessToken?: string;
    user: {
      id: string;
      email?: string | null;
      name?: string | null;
      roles?: string[];
    };
  }

  interface User extends NextAuthUser {
    roles?: string[];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    roles?: string[];
  }
}

/**
 * Refreshes the access token using the refresh token
 */
async function refreshAccessToken(token: JWT): Promise<JWT> {
  // If token is still valid (with 1 minute buffer), return as-is
  if (
    token.expiresAt &&
    Date.now() < token.expiresAt * 1000 - 60000
  ) {
    return token;
  }

  if (!token.refreshToken) {
    return token;
  }

  try {
    const response = await fetch(
      `${process.env.KEYCLOAK_ISSUER}/protocol/openid-connect/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.KEYCLOAK_ID!,
          client_secret: process.env.KEYCLOAK_SECRET!,
          grant_type: "refresh_token",
          refresh_token: token.refreshToken,
        }),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to refresh access token");
    }

    const refreshed = await response.json();

    return {
      ...token,
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token ?? token.refreshToken,
      expiresAt: Math.floor(Date.now() / 1000) + refreshed.expires_in,
    };
  } catch (error) {
    console.error("Error refreshing access token:", error);
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }
}

/**
 * Extract roles from the Keycloak token
 */
function extractRoles(token: JWT): string[] {
  try {
    // Keycloak stores roles in resource_access or realm_access
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const realmRoles = (token as any).realm_access?.roles || [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const resourceRoles =
      (token as any).resource_access?.[process.env.KEYCLOAK_ID!]?.roles || [];
    return [...realmRoles, ...resourceRoles];
  } catch (error) {
    console.error("Error extracting roles:", error);
    return [];
  }
}

export const authOptions: AuthOptions = {
  providers: [
    KeycloakProvider({
      clientId: process.env.KEYCLOAK_ID!,
      clientSecret: process.env.KEYCLOAK_SECRET!,
      issuer: process.env.KEYCLOAK_ISSUER!,
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      // Initial sign in
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.expiresAt = account.expires_at;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        token.roles = extractRoles(profile as any);
      }

      // Handle token refresh
      return refreshAccessToken(token);
    },
    async session({ session, token }): Promise<Session> {
      // Add custom properties to session
      session.accessToken = token.accessToken;
      session.user.id = token.sub || "";
      session.user.roles = token.roles;

      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
};
