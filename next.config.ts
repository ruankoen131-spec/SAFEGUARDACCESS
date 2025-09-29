
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // --- Environment Variables ---
  // We explicitly define all environment variables here to ensure they are
  // available on both the client and server side.
  env: {
    NEXT_PUBLIC_FIREBASE_API_KEY: "AIzaSyCObAUVfH25lI67LZEshK0G2DNqyPjr0_Q",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "safeguard-access-5.firebaseapp.com",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "safeguard-access-5",
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "safeguard-access-5.firebasestorage.app",
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "224801097612",
    NEXT_PUBLIC_FIREBASE_APP_ID: "1:224801097612:web:34d87644dab6fa837df8a9",
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: "G-BP1G3W4Z64",
    PAYFAST_MERCHANT_ID: process.env.PAYFAST_MERCHANT_ID,
    PAYFAST_MERCHANT_KEY: process.env.PAYFAST_MERCHANT_KEY,
    PAYFAST_PASSPHRASE: process.env.PAYFAST_PASSPHRASE,
  },

  // --- Build Behavior ---
  // These settings are for development convenience. They allow the app to build
  // even if there are TypeScript or ESLint errors.
  // For production, it's highly recommended to set these to `false` to enforce code quality.
  typescript: {
    // ⚠️ This lets the build succeed even if there are type errors.
    ignoreBuildErrors: true,
  },
  eslint: {
    // ⚠️ This hides ESLint errors during build.
    ignoreDuringBuilds: true,
  },

  // This property allows the Next.js dev server to accept requests from the
  // Firebase Studio environment, preventing cross-origin errors.
  experimental: {
    allowedDevOrigins: [
      "https://*.cluster-ikslh4rdsnbqsvu5nw3v4dqjj2.cloudworkstations.dev",
    ],
  },


  // --- Image Optimization ---
  // This allows Next.js's <Image> component to optimize images from external domains.
  // Add any new domains your app uses for images here.
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'iili.io',
        pathname: '/**',
      },
    ],
  },

  // --- CORS Headers for Development ---
  // This is crucial for allowing the Firebase Studio environment (running on cloudworkstations.dev)
  // to communicate with your Next.js application's API routes.
  // Without this, browser security would block requests from the editor to your app.
  async headers() {
    return [
      {
        // Apply CORS headers to all API routes
        source: '/api/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: 'https://*.cluster-ikslh4rdsnbqsvu5nw3v4dqjj2.cloudworkstations.dev',
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET,POST,PUT,DELETE,OPTIONS',
          },
          {
            key: 'Access-control-Allow-Headers',
            value: 'Content-Type, Authorization',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
