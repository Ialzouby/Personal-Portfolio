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
  // The garage's models and pictures are large and change rarely: a browser keeps them for a day and
  // may use its copy for a week while it fetches a fresh one, so a second visit does not download
  // them again. (Without this they are served with max-age=0 and checked on every visit.)
  async headers() {
    const cache = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];
    return [
      { source: '/models/:path*', headers: cache },
      { source: '/images/:path*', headers: cache },
      { source: '/research-portfolio/assets/img/:path*', headers: cache },
    ];
  },
  // The Research Portfolio is the static site in public/research-portfolio (made for a class), served at clean addresses
  async rewrites() {
    return [
      { source: '/research-portfolio', destination: '/research-portfolio/index.html' },
      { source: '/research-portfolio/:page(research|projects|teaching)', destination: '/research-portfolio/:page.html' },
    ];
  },
  async redirects() {
    // the old portfolio pages: the Research Portfolio is now the class site in public/research-portfolio
    const portfolio = [
      ['/about', ''], ['/research', '/research'], ['/portfolio', '/projects'], ['/portfolio_details/:id*', '/projects'],
      ['/speaking', '/teaching'], ['/presentations', '/teaching'], ['/leadership', '/teaching'], ['/resume', ''],
    ].map(([source, page]) => ({ source, destination: `/research-portfolio${page}`, permanent: false }));
    // one address for search engines: www and the Railway address forward to the main domain
    const hosts = ['www.issamalzouby.com', 'issam.up.railway.app'].map((host) => ({
      source: '/:path*', has: [{ type: 'host', value: host }], destination: 'https://issamalzouby.com/:path*', permanent: true,
    }));
    return [
      ...hosts,
      ...portfolio,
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
