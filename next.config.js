/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['fastly.4sqi.net', 'igx.4sqi.net'],
  },
  experimental: {
    serverActions: true,
  },
};

module.exports = nextConfig;
