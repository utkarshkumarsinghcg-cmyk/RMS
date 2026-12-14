/** @type {import('next').NextConfig} */
const nextConfig = {
  // Socket.IO's path is `/socket.io/` (trailing slash). Without this Next 308-redirects it to
  // `/socket.io`, which the API 404s, so the proxied handshake would never connect.
  skipTrailingSlashRedirect: true,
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
      // Socket.IO handshake + long-polling go through the same origin so the httpOnly
      // session cookie is sent. (WebSocket upgrade may not pass a rewrite; Socket.IO then
      // stays on HTTP long-polling, which does.)
      {
        source: '/socket.io/',
        destination: `${apiBase}/socket.io/`,
      },
      {
        source: '/socket.io/:path+',
        destination: `${apiBase}/socket.io/:path+`,
      },
    ];
  },
};

export default nextConfig;
