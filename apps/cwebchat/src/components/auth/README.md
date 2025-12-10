# Authentication Components

This directory contains authentication-related components for the cwebchat application.

## Components

### LoginButton

A button component that initiates the Keycloak authentication flow.

**Usage:**
```tsx
import { LoginButton } from '@/components/auth/LoginButton';

<LoginButton
  callbackUrl="/dashboard"
  className="custom-class"
>
  Custom Login Text
</LoginButton>
```

**Props:**
- `className` (optional): CSS class name for styling
- `children` (optional): Button text (default: "Sign In")
- `callbackUrl` (optional): URL to redirect to after login (default: "/")

### UserMenu

A component that displays user information and provides logout functionality.

**Usage:**
```tsx
import { UserMenu } from '@/components/auth/UserMenu';

<UserMenu className="custom-class" />
```

**Props:**
- `className` (optional): CSS class name for styling

**Features:**
- Shows loading state while checking authentication
- Displays LoginButton if user is not authenticated
- Shows user name, email, and roles when authenticated
- Provides logout button

## Custom Hook

### useAuth

A custom hook for accessing authentication state.

**Usage:**
```tsx
import { useAuth } from '@/hooks/useAuth';

function MyComponent() {
  const { user, accessToken, isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <div>Loading...</div>;
  if (!isAuthenticated) return <div>Please login</div>;

  return <div>Welcome {user.name}!</div>;
}
```

**Returns:**
- `user`: User object with id, name, email, and roles
- `accessToken`: JWT access token for API calls
- `isAuthenticated`: Boolean indicating if user is authenticated
- `isLoading`: Boolean indicating if authentication is still loading
- `status`: NextAuth session status

## Protected Routes

Routes are protected using the middleware defined in `src/middleware.ts`.

Protected routes:
- `/chat/*`
- `/settings/*`
- `/conversations/*`

Unauthenticated users will be redirected to `/login`.
