const nextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: '3mb' },
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
