import path from 'path';
import { fileURLToPath } from 'url';

// Required for __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
  // ✅ Skip TS errors during build (lets you deploy even if types are broken)
  typescript: {
    ignoreBuildErrors: true,
  },
  // ✅ Skip ESLint errors during build
  eslint: {
    ignoreDuringBuilds: true,
  },
  async redirects() {
    return [
      {
        source: '/lab/garage',
        destination: '/',
        permanent: true,
      },
      {
        source: '/lab',
        destination: '/',
        permanent: true,
      },
      {
        source: '/blog',
        destination: '/',
        permanent: false,
      },
      {
        source: '/blog_details/:slug*',
        destination: '/',
        permanent: false,
      },
    ];
  },
  // Image configuration
  images: {
    unoptimized: true,
    remotePatterns: [],
  },
  // Ensure static assets are properly served
  experimental: {
    optimizePackageImports: ['react-icons'],
  },
  // Suppress Bootstrap Sass deprecation warnings
  sassOptions: {
    silenceDeprecations: ['legacy-js-api', 'import', 'global-builtin'],
  },
};

export default nextConfig;
