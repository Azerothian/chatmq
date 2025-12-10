// Unit tests for RBAC validation

import { AuthorizationError, type FunctionRegistration, type UserContext } from "@chatmq/shared";
import { describe, it, expect, beforeEach } from "vitest";

import {
  initializeRBAC,
  getRBACConfig,
  resetRBACConfig,
  hasRole,
  isAdmin,
  hasPermission,
  hasAllPermissions,
  isAuthenticated,
  validateAuthorization,
  isAuthorized,
} from "./rbac.js";

describe("RBAC Configuration", () => {
  beforeEach(() => {
    resetRBACConfig();
  });

  it("should initialize with default configuration", () => {
    const config = getRBACConfig();
    expect(config.adminRole).toBe("admin");
    expect(config.defaultPermissions).toEqual(["authenticated"]);
  });

  it("should allow custom configuration", () => {
    initializeRBAC({
      adminRole: "superadmin",
      defaultPermissions: ["basic", "read"],
    });

    const config = getRBACConfig();
    expect(config.adminRole).toBe("superadmin");
    expect(config.defaultPermissions).toEqual(["basic", "read"]);
  });

  it("should reset to default configuration", () => {
    initializeRBAC({ adminRole: "superadmin" });
    resetRBACConfig();

    const config = getRBACConfig();
    expect(config.adminRole).toBe("admin");
  });
});

describe("Role Checks", () => {
  it("should detect if user has a role", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user", "editor"],
      permissions: [],
    };

    expect(hasRole(user, "user")).toBe(true);
    expect(hasRole(user, "editor")).toBe(true);
    expect(hasRole(user, "admin")).toBe(false);
  });

  it("should detect admin role", () => {
    const admin: UserContext = {
      userId: "admin1",
      roles: ["admin", "user"],
      permissions: [],
    };

    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: [],
    };

    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(user)).toBe(false);
  });

  it("should respect custom admin role", () => {
    initializeRBAC({ adminRole: "superadmin" });

    const superadmin: UserContext = {
      userId: "super1",
      roles: ["superadmin"],
      permissions: [],
    };

    const admin: UserContext = {
      userId: "admin1",
      roles: ["admin"],
      permissions: [],
    };

    expect(isAdmin(superadmin)).toBe(true);
    expect(isAdmin(admin)).toBe(false);
  });
});

describe("Permission Checks", () => {
  it("should detect if user has a permission from permissions array", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read", "data.write"],
    };

    expect(hasPermission(user, "data.read")).toBe(true);
    expect(hasPermission(user, "data.write")).toBe(true);
    expect(hasPermission(user, "admin")).toBe(false);
  });

  it("should detect if user has a permission from roles array", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user", "data.read"],
      permissions: [],
    };

    expect(hasPermission(user, "data.read")).toBe(true);
    expect(hasPermission(user, "user")).toBe(true);
  });

  it("should check permissions in both roles and permissions arrays", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read"],
    };

    expect(hasPermission(user, "user")).toBe(true);
    expect(hasPermission(user, "data.read")).toBe(true);
  });

  it("should check if user has all required permissions", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read", "data.write"],
    };

    expect(hasAllPermissions(user, ["data.read"])).toBe(true);
    expect(hasAllPermissions(user, ["data.read", "data.write"])).toBe(true);
    expect(hasAllPermissions(user, ["data.read", "admin"])).toBe(false);
    expect(hasAllPermissions(user, [])).toBe(true);
  });
});

describe("Authentication Checks", () => {
  it("should detect authenticated users", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: [],
      anonymous: false,
    };

    expect(isAuthenticated(user)).toBe(true);
  });

  it("should detect anonymous users by flag", () => {
    const anonymous: UserContext = {
      userId: "anonymous",
      roles: ["anonymous"],
      permissions: [],
      anonymous: true,
    };

    expect(isAuthenticated(anonymous)).toBe(false);
  });

  it("should detect anonymous users by userId", () => {
    const anonymous: UserContext = {
      userId: "anonymous",
      roles: ["anonymous"],
      permissions: [],
    };

    expect(isAuthenticated(anonymous)).toBe(false);
  });
});

describe("Authorization Validation", () => {
  beforeEach(() => {
    resetRBACConfig();
  });

  it("should allow admin to access any function", () => {
    const admin: UserContext = {
      userId: "admin1",
      roles: ["admin"],
      permissions: [],
    };

    const fn: FunctionRegistration = {
      name: "restrictedFunction",
      tags: ["admin"],
      permissions: ["admin", "data.write", "data.delete"],
    };

    expect(() => validateAuthorization(admin, fn)).not.toThrow();
  });

  it("should allow user with correct permissions", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read"],
    };

    const fn: FunctionRegistration = {
      name: "readData",
      tags: ["data"],
      permissions: ["data.read"],
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });

  it("should block user missing permissions", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read"],
    };

    const fn: FunctionRegistration = {
      name: "writeData",
      tags: ["data"],
      permissions: ["data.write"],
    };

    expect(() => validateAuthorization(user, fn)).toThrow(AuthorizationError);
    expect(() => validateAuthorization(user, fn)).toThrow(/Insufficient permissions/);
  });

  it("should block anonymous user from authenticated function", () => {
    const anonymous: UserContext = {
      userId: "anonymous",
      roles: ["anonymous"],
      permissions: [],
      anonymous: true,
    };

    const fn: FunctionRegistration = {
      name: "userFunction",
      tags: ["user"],
      permissions: ["authenticated"],
    };

    expect(() => validateAuthorization(anonymous, fn)).toThrow(AuthorizationError);
    expect(() => validateAuthorization(anonymous, fn)).toThrow(/Authentication required/);
  });

  it("should allow authenticated user for function without permissions", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: [],
      anonymous: false,
    };

    const fn: FunctionRegistration = {
      name: "publicFunction",
      tags: ["public"],
      permissions: [],
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });

  it("should require authentication for function without permissions", () => {
    const anonymous: UserContext = {
      userId: "anonymous",
      roles: ["anonymous"],
      permissions: [],
      anonymous: true,
    };

    const fn: FunctionRegistration = {
      name: "publicFunction",
      tags: ["public"],
      permissions: [],
    };

    expect(() => validateAuthorization(anonymous, fn)).toThrow(AuthorizationError);
  });

  it("should check all required permissions", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read"],
    };

    const fn: FunctionRegistration = {
      name: "writeData",
      tags: ["data"],
      permissions: ["data.read", "data.write"],
    };

    expect(() => validateAuthorization(user, fn)).toThrow(AuthorizationError);
  });

  it("should include context details in authorization error", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read"],
    };

    const fn: FunctionRegistration = {
      name: "writeData",
      tags: ["data"],
      permissions: ["data.write", "data.delete"],
    };

    try {
      validateAuthorization(user, fn);
      expect.fail("Should have thrown AuthorizationError");
    } catch (error) {
      expect(error).toBeInstanceOf(AuthorizationError);
      const authError = error as AuthorizationError;
      expect(authError.context).toMatchObject({
        function: "writeData",
        reason: "missing_permissions",
        requiredPermissions: ["data.write", "data.delete"],
        missingPermissions: ["data.write", "data.delete"],
        userRoles: ["user"],
        userPermissions: ["data.read"],
      });
    }
  });

  it("should allow function with undefined permissions if authenticated", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: [],
      anonymous: false,
    };

    const fn: FunctionRegistration = {
      name: "anyFunction",
      tags: ["any"],
      // permissions field is undefined
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });
});

describe("isAuthorized Helper", () => {
  it("should return true for authorized user", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read"],
    };

    const fn: FunctionRegistration = {
      name: "readData",
      tags: ["data"],
      permissions: ["data.read"],
    };

    expect(isAuthorized(user, fn)).toBe(true);
  });

  it("should return false for unauthorized user", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read"],
    };

    const fn: FunctionRegistration = {
      name: "writeData",
      tags: ["data"],
      permissions: ["data.write"],
    };

    expect(isAuthorized(user, fn)).toBe(false);
  });

  it("should return true for admin user", () => {
    const admin: UserContext = {
      userId: "admin1",
      roles: ["admin"],
      permissions: [],
    };

    const fn: FunctionRegistration = {
      name: "restrictedFunction",
      tags: ["admin"],
      permissions: ["admin", "data.delete"],
    };

    expect(isAuthorized(admin, fn)).toBe(true);
  });
});

describe("Permission Categories", () => {
  it("should validate authenticated permission", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["authenticated"],
    };

    const fn: FunctionRegistration = {
      name: "userFunction",
      tags: ["user"],
      permissions: ["authenticated"],
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });

  it("should validate admin permission", () => {
    const admin: UserContext = {
      userId: "admin1",
      roles: ["admin"],
      permissions: [],
    };

    const fn: FunctionRegistration = {
      name: "adminFunction",
      tags: ["admin"],
      permissions: ["admin"],
    };

    expect(() => validateAuthorization(admin, fn)).not.toThrow();
  });

  it("should validate data.read permission", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read"],
    };

    const fn: FunctionRegistration = {
      name: "readData",
      tags: ["data"],
      permissions: ["data.read"],
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });

  it("should validate data.write permission", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.write"],
    };

    const fn: FunctionRegistration = {
      name: "writeData",
      tags: ["data"],
      permissions: ["data.write"],
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });

  it("should validate llm.execute permission", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["llm.execute"],
    };

    const fn: FunctionRegistration = {
      name: "executeLLM",
      tags: ["llm"],
      permissions: ["llm.execute"],
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });

  it("should validate mcp.execute permission", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["mcp.execute"],
    };

    const fn: FunctionRegistration = {
      name: "executeMCP",
      tags: ["mcp"],
      permissions: ["mcp.execute"],
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });

  it("should validate multiple permission categories", () => {
    const user: UserContext = {
      userId: "user1",
      roles: ["user"],
      permissions: ["data.read", "data.write", "llm.execute"],
    };

    const fn: FunctionRegistration = {
      name: "complexFunction",
      tags: ["data", "llm"],
      permissions: ["data.read", "data.write", "llm.execute"],
    };

    expect(() => validateAuthorization(user, fn)).not.toThrow();
  });
});
