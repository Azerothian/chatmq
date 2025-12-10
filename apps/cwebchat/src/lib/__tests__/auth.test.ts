/* eslint-disable @typescript-eslint/no-explicit-any */
import type { JWT } from "next-auth/jwt";

import { authOptions } from "../auth";

// Mock fetch globally
global.fetch = jest.fn();

describe("Auth Configuration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.KEYCLOAK_ID = "test-client-id";
    process.env.KEYCLOAK_SECRET = "test-client-secret";
    process.env.KEYCLOAK_ISSUER = "https://keycloak.example.com/realms/test";
  });

  afterEach(() => {
    delete process.env.KEYCLOAK_ID;
    delete process.env.KEYCLOAK_SECRET;
    delete process.env.KEYCLOAK_ISSUER;
  });

  describe("authOptions", () => {
    it("should have keycloak provider configured", () => {
      expect(authOptions.providers).toHaveLength(1);
      expect(authOptions.providers[0]).toBeDefined();
    });

    it("should configure custom sign-in page", () => {
      expect(authOptions.pages?.signIn).toBe("/login");
    });

    it("should use JWT session strategy", () => {
      expect(authOptions.session?.strategy).toBe("jwt");
    });

    it("should have jwt callback defined", () => {
      expect(authOptions.callbacks?.jwt).toBeDefined();
    });

    it("should have session callback defined", () => {
      expect(authOptions.callbacks?.session).toBeDefined();
    });
  });

  describe("JWT callback", () => {
    it("should set tokens on initial sign in", async () => {
      const mockAccount = {
        access_token: "test-access-token",
        refresh_token: "test-refresh-token",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      };

      const mockProfile = {
        realm_access: { roles: ["user", "admin"] },
      };

      const token: JWT = {
        sub: "user-123",
      };

      const result = await authOptions.callbacks!.jwt!({
        token,
        account: mockAccount as any,
        profile: mockProfile as any,
        trigger: "signIn",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(result.accessToken).toBe("test-access-token");
      expect(result.refreshToken).toBe("test-refresh-token");
      expect(result.expiresAt).toBe(mockAccount.expires_at);
      expect(result.roles).toEqual(["user", "admin"]);
    });

    it("should extract roles from realm_access", async () => {
      const mockProfile = {
        realm_access: { roles: ["user", "moderator"] },
      };

      const token: JWT = { sub: "user-123" };

      const result = await authOptions.callbacks!.jwt!({
        token,
        account: {
          access_token: "token",
          refresh_token: "refresh",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
        } as any,
        profile: mockProfile as any,
        trigger: "signIn",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(result.roles).toEqual(["user", "moderator"]);
    });

    it("should extract roles from resource_access", async () => {
      const mockProfile = {
        resource_access: {
          "test-client-id": { roles: ["client-user"] },
        },
      };

      const token: JWT = { sub: "user-123" };

      const result = await authOptions.callbacks!.jwt!({
        token,
        account: {
          access_token: "token",
          refresh_token: "refresh",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
        } as any,
        profile: mockProfile as any,
        trigger: "signIn",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(result.roles).toEqual(["client-user"]);
    });

    it("should return token without refresh if still valid", async () => {
      const futureExpiry = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
      const token: JWT = {
        sub: "user-123",
        accessToken: "existing-token",
        refreshToken: "refresh-token",
        expiresAt: futureExpiry,
      };

      const result = await authOptions.callbacks!.jwt!({
        token,
        account: undefined,
        profile: undefined,
        trigger: "update",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(result.accessToken).toBe("existing-token");
      expect(fetch).not.toHaveBeenCalled();
    });

    it("should refresh token if expiring soon", async () => {
      const soonExpiry = Math.floor(Date.now() / 1000) + 30; // 30 seconds from now
      const token: JWT = {
        sub: "user-123",
        accessToken: "old-token",
        refreshToken: "refresh-token",
        expiresAt: soonExpiry,
      };

      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: "new-token",
          refresh_token: "new-refresh-token",
          expires_in: 3600,
        }),
      });

      const result = await authOptions.callbacks!.jwt!({
        token,
        account: undefined,
        profile: undefined,
        trigger: "update",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(result.accessToken).toBe("new-token");
      expect(result.refreshToken).toBe("new-refresh-token");
      expect(fetch).toHaveBeenCalledWith(
        "https://keycloak.example.com/realms/test/protocol/openid-connect/token",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
        })
      );
    });

    it("should handle refresh token error gracefully", async () => {
      const expiredToken: JWT = {
        sub: "user-123",
        accessToken: "expired-token",
        refreshToken: "refresh-token",
        expiresAt: Math.floor(Date.now() / 1000) - 100,
      };

      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 401,
      });

      const result = await authOptions.callbacks!.jwt!({
        token: expiredToken,
        account: undefined,
        profile: undefined,
        trigger: "update",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(result.error).toBe("RefreshAccessTokenError");
    });

    it("should not refresh if token has no refreshToken", async () => {
      const tokenWithoutRefresh: JWT = {
        sub: "user-123",
        accessToken: "old-token",
        expiresAt: Math.floor(Date.now() / 1000) - 100,
      };

      const result = await authOptions.callbacks!.jwt!({
        token: tokenWithoutRefresh,
        account: undefined,
        profile: undefined,
        trigger: "update",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(fetch).not.toHaveBeenCalled();
      expect(result.accessToken).toBe("old-token");
    });

    it("should handle fetch error during token refresh", async () => {
      const expiredToken: JWT = {
        sub: "user-123",
        accessToken: "expired-token",
        refreshToken: "refresh-token",
        expiresAt: Math.floor(Date.now() / 1000) - 100,
      };

      (fetch as jest.Mock).mockRejectedValueOnce(new Error("Network error"));

      const result = await authOptions.callbacks!.jwt!({
        token: expiredToken,
        account: undefined,
        profile: undefined,
        trigger: "update",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(result.error).toBe("RefreshAccessTokenError");
    });

    it("should keep existing refresh token if new one not provided", async () => {
      const expiredToken: JWT = {
        sub: "user-123",
        accessToken: "old-token",
        refreshToken: "old-refresh-token",
        expiresAt: Math.floor(Date.now() / 1000) - 100,
      };

      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: "new-token",
          expires_in: 3600,
          // No refresh_token in response
        }),
      });

      const result = await authOptions.callbacks!.jwt!({
        token: expiredToken,
        account: undefined,
        profile: undefined,
        trigger: "update",
        isNewUser: false,
        session: undefined,
        user: undefined as any,
      });

      expect(result.refreshToken).toBe("old-refresh-token");
    });
  });

  describe("Session callback", () => {
    it("should add accessToken to session", async () => {
      const token: JWT = {
        sub: "user-123",
        accessToken: "test-access-token",
        roles: ["user"],
      };

      const session = {
        user: { id: "", email: null, name: null },
        expires: new Date().toISOString(),
      };

      const result = await authOptions.callbacks!.session!({
        session,
        token,
        trigger: "getSession",
        newSession: undefined as any,
        user: undefined as any,
      });

      expect(result.accessToken).toBe("test-access-token");
    });

    it("should add user id to session", async () => {
      const token: JWT = {
        sub: "user-456",
        accessToken: "token",
      };

      const session = {
        user: { id: "", email: null, name: null },
        expires: new Date().toISOString(),
      };

      const result = await authOptions.callbacks!.session!({
        session,
        token,
        trigger: "getSession",
        newSession: undefined as any,
        user: undefined as any,
      });

      expect(result.user.id).toBe("user-456");
    });

    it("should add roles to session user", async () => {
      const token: JWT = {
        sub: "user-123",
        accessToken: "token",
        roles: ["admin", "moderator"],
      };

      const session = {
        user: { id: "", email: null, name: null },
        expires: new Date().toISOString(),
      };

      const result = await authOptions.callbacks!.session!({
        session,
        token,
        trigger: "getSession",
        newSession: undefined as any,
        user: undefined as any,
      });

      expect(result.user.roles).toEqual(["admin", "moderator"]);
    });

    it("should handle missing token properties", async () => {
      const token: JWT = {};

      const session = {
        user: { id: "", email: null, name: null },
        expires: new Date().toISOString(),
      };

      const result = await authOptions.callbacks!.session!({
        session,
        token,
        trigger: "getSession",
        newSession: undefined as any,
        user: undefined as any,
      });

      expect(result.user.id).toBe("");
      expect(result.accessToken).toBeUndefined();
    });
  });
});
