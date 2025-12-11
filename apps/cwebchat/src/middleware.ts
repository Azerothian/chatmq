import { withAuth } from "next-auth/middleware";

/**
 * Middleware to protect routes with authentication
 * Routes matching the matcher pattern will require authentication
 */
export default withAuth({
  pages: {
    signIn: "/login",
  },
});

/**
 * Configure which routes require authentication
 */
export const config = {
  matcher: [
    "/chat/:path*",
    "/kb/:path*",
    "/settings/:path*",
    "/conversations/:path*",
  ],
};
