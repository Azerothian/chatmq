/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@chatmq/shared"],
  eslint: {
    ignoreDuringBuilds: false,
    dirs: ['src/app', 'src/components', 'src/hooks', 'src/lib'],
  },
  // Enable standalone output for Docker builds
  output: process.env.DOCKER_BUILD === 'true' ? 'standalone' : undefined,
};

module.exports = nextConfig;
