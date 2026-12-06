/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@rms/constants', '@rms/types', '@rms/validators'],
  eslint: {
    // Lint runs as a dedicated workspace step (`pnpm lint`) in CI/local gates.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
