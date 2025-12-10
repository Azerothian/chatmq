/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@chatmq/shared"],
  eslint: {
    ignoreDuringBuilds: false,
    dirs: ['src/app', 'src/components', 'src/hooks', 'src/lib'],
  },
};

module.exports = nextConfig;
