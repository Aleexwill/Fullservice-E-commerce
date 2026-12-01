/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: '/clientes', destination: '/innovacion', permanent: true },
    ];
  },
  trailingSlash: false,
  // web-push es CommonJS con dependencias nativas de Node: se carga desde node_modules, sin empaquetarlo
  experimental: { serverComponentsExternalPackages: ['web-push'] },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
};

export default nextConfig;
