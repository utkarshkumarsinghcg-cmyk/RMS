/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@rms/constants', '@rms/types', '@rms/validators'],
};

export default nextConfig;
