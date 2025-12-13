// RBAC (Role-Based Access Control) validation logic

import { AuthorizationError, type FunctionRegistration, type UserContext } from "@chatmq/shared";

export interface RBACConfig {
  adminRole: string; // Role that bypasses all checks
  defaultPermissions: string[]; // Permissions for authenticated users
}

const DEFAULT_CONFIG: RBACConfig = {
  adminRole: "admin",
  defaultPermissions: ["authenticated"],
};

let currentConfig: RBACConfig = { ...DEFAULT_CONFIG };

/**
 * Initialize RBAC with custom configuration
 */
export function initializeRBAC(config: Partial<RBACConfig>): void {
  currentConfig = {
    ...DEFAULT_CONFIG,
    ...config,
  };
}

/**
 * Get current RBAC configuration
 */
export function getRBACConfig(): RBACConfig {
  return { ...currentConfig };
}

/**
 * Reset RBAC configuration to defaults (useful for testing)
 */
export function resetRBACConfig(): void {
  currentConfig = { ...DEFAULT_CONFIG };
}

/**
 * Check if a user has a specific role
 */
export function hasRole(userContext: UserContext, role: string): boolean {
  return userContext.roles.includes(role);
}

/**
 * Check if a user is an admin (bypasses all permission checks)
 */
export function isAdmin(userContext: UserContext): boolean {
  return hasRole(userContext, currentConfig.adminRole);
}

/**
 * Check if a user has a specific permission
 */
export function hasPermission(userContext: UserContext, permission: string): boolean {
  // Special case: "authenticated" permission is granted to all non-anonymous users
  if (permission === "authenticated" && isAuthenticated(userContext)) {
    return true;
  }

  // Special case: "service" permission is granted to registered services
  // Services are identified by having a service name in their context (not a user ID)
  // This allows service-to-service calls for internal functions
  if (permission === "service" && userContext.isService) {
    return true;
  }

  // Get permissions from context (can be in permissions array or roles array)
  const userPermissions = [
    ...(userContext.permissions || []),
    ...userContext.roles,
    // Add default permissions for authenticated users
    ...(isAuthenticated(userContext) ? currentConfig.defaultPermissions : []),
  ];

  return userPermissions.includes(permission);
}

/**
 * Check if a user has all required permissions
 */
export function hasAllPermissions(
  userContext: UserContext,
  requiredPermissions: string[]
): boolean {
  return requiredPermissions.every((permission) => hasPermission(userContext, permission));
}

/**
 * Check if a user is authenticated (not anonymous)
 * Services are considered "authenticated" for the purposes of authorization
 */
export function isAuthenticated(userContext: UserContext): boolean {
  // Services are considered authenticated
  if (userContext.isService) {
    return true;
  }
  return !userContext.anonymous && userContext.userId !== "anonymous";
}

/**
 * Validate user authorization for a function
 * @param userContext - The user context from JWT or anonymous
 * @param functionRegistration - The function registration with permissions
 * @throws AuthorizationError if user is not authorized
 */
export function validateAuthorization(
  userContext: UserContext,
  functionRegistration: FunctionRegistration
): void {
  // If function has no permissions specified, only require authentication
  if (!functionRegistration.permissions || functionRegistration.permissions.length === 0) {
    // Check if authentication is required (default: true)
    const requireAuth = functionRegistration.permissions !== undefined || true;

    if (requireAuth && !isAuthenticated(userContext)) {
      throw new AuthorizationError(
        `Authentication required for function: ${functionRegistration.name}`,
        {
          function: functionRegistration.name,
          reason: "not_authenticated",
        }
      );
    }

    // If authenticated or no auth required, allow
    return;
  }

  // Admin role bypasses all permission checks
  if (isAdmin(userContext)) {
    return;
  }

  // Check if user is authenticated for functions with permissions
  if (!isAuthenticated(userContext)) {
    throw new AuthorizationError(
      `Authentication required for function: ${functionRegistration.name}`,
      {
        function: functionRegistration.name,
        reason: "not_authenticated",
        requiredPermissions: functionRegistration.permissions,
      }
    );
  }

  // Check if user has all required permissions
  const missingPermissions = functionRegistration.permissions.filter(
    (permission) => !hasPermission(userContext, permission)
  );

  if (missingPermissions.length > 0) {
    throw new AuthorizationError(
      `Insufficient permissions for function: ${functionRegistration.name}`,
      {
        function: functionRegistration.name,
        reason: "missing_permissions",
        requiredPermissions: functionRegistration.permissions,
        missingPermissions,
        userRoles: userContext.roles,
        userPermissions: userContext.permissions || [],
      }
    );
  }
}

/**
 * Check if user is authorized for a function (returns boolean instead of throwing)
 */
export function isAuthorized(
  userContext: UserContext,
  functionRegistration: FunctionRegistration
): boolean {
  try {
    validateAuthorization(userContext, functionRegistration);
    return true;
  } catch {
    return false;
  }
}
