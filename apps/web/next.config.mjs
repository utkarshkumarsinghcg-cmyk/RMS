/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@rms/constants', '@rms/types', '@rms/validators'],
  eslint: {
    // Lint runs as a dedicated workspace step (`pnpm lint`) in CI/local gates.
    ignoreDuringBuilds: true,
  },
  async rewrites() {
    const apiBase = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiBase}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
