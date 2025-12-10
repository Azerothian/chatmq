# Task 015: cwebchat Keycloak Authentication

## Overview
Implement Keycloak OpenID Connect authentication flow in the NextJS web application.

## Dependencies
- Task 003: cserv JWT auth (for token validation)

## Acceptance Criteria
- [ ] Redirect to Keycloak for login
- [ ] Handle OAuth callback
- [ ] Store tokens in secure session
- [ ] Automatic token refresh
- [ ] Logout functionality
- [ ] Protected routes

## Files to Modify/Create

### New Files
- `apps/cwebchat/src/lib/auth.ts` - Auth configuration
- `apps/cwebchat/src/app/api/auth/[...nextauth]/route.ts` - NextAuth routes
- `apps/cwebchat/src/middleware.ts` - Route protection
- `apps/cwebchat/src/components/auth/LoginButton.tsx`
- `apps/cwebchat/src/components/auth/UserMenu.tsx`

### Modified Files
- `apps/cwebchat/src/app/layout.tsx` - Add session provider
- `apps/cwebchat/src/app/providers.tsx` - Add auth provider
- `apps/cwebchat/package.json` - Add next-auth

## Implementation Details

### NextAuth Configuration
```typescript
// apps/cwebchat/src/lib/auth.ts
import KeycloakProvider from 'next-auth/providers/keycloak';

export const authOptions: NextAuthOptions = {
  providers: [
    KeycloakProvider({
      clientId: process.env.KEYCLOAK_ID!,
      clientSecret: process.env.KEYCLOAK_SECRET!,
      issuer: process.env.KEYCLOAK_ISSUER!,
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.expiresAt = account.expires_at;
      }
      // Handle token refresh
      return refreshAccessToken(token);
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken;
      session.user.id = token.sub;
      session.user.roles = token.roles;
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
};
```

### Token Refresh
```typescript
async function refreshAccessToken(token: JWT): Promise<JWT> {
  if (Date.now() < token.expiresAt * 1000 - 60000) {
    return token; // Still valid
  }

  const response = await fetch(`${process.env.KEYCLOAK_ISSUER}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.KEYCLOAK_ID!,
      client_secret: process.env.KEYCLOAK_SECRET!,
      grant_type: 'refresh_token',
      refresh_token: token.refreshToken,
    }),
  });

  const refreshed = await response.json();
  return {
    ...token,
    accessToken: refreshed.access_token,
    refreshToken: refreshed.refresh_token ?? token.refreshToken,
    expiresAt: Math.floor(Date.now() / 1000) + refreshed.expires_in,
  };
}
```

### Route Protection
```typescript
// apps/cwebchat/src/middleware.ts
import { withAuth } from 'next-auth/middleware';

export default withAuth({
  pages: {
    signIn: '/login',
  },
});

export const config = {
  matcher: ['/chat/:path*', '/settings/:path*'],
};
```

### Session Hook
```typescript
// Client-side session access
'use client';
import { useSession } from 'next-auth/react';

export function useAuth() {
  const { data: session, status } = useSession();
  return {
    user: session?.user,
    accessToken: session?.accessToken,
    isAuthenticated: status === 'authenticated',
    isLoading: status === 'loading',
  };
}
```

## Unit Tests
- [ ] Auth config validates correctly
- [ ] Token refresh logic works
- [ ] Session callback extracts roles
- [ ] Middleware protects routes

**Coverage Target: 80%**

## E2E Tests
- [ ] User can log in via Keycloak
- [ ] Protected routes redirect to login
- [ ] User info displayed after login
- [ ] Logout clears session

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cwebchat
```

## On Completion
Update `docs/progress.md`:
- Mark task 015 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
