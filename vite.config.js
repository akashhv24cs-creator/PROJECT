import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';

function loadFunctionsEnv() {
  const candidatePaths = [
    path.resolve(__dirname, 'functions', '.env'),
    path.resolve(process.cwd(), 'functions', '.env'),
    path.resolve(__dirname, '.env'),
    path.resolve(process.cwd(), '.env'),
  ];
  const envVars = {};
  for (const envPath of candidatePaths) {
    if (fs.existsSync(envPath)) {
      try {
        const lines = fs.readFileSync(envPath, 'utf8').split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed && !trimmed.startsWith('#')) {
            const eqIdx = trimmed.indexOf('=');
            if (eqIdx !== -1) {
              const key = trimmed.slice(0, eqIdx).trim();
              const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
              if (key && !envVars[key]) envVars[key] = val;
            }
          }
        }
      } catch (_) {}
    }
  }
  return envVars;
}

function registerDevMiddlewares(middlewares) {
      middlewares.use('/api/create-razorpay-order', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });

        req.on('end', async () => {
          try {
            const data = JSON.parse(body || '{}');
            const functionsEnv = loadFunctionsEnv();
            const keyId = process.env.RAZORPAY_KEY_ID || functionsEnv.RAZORPAY_KEY_ID;
            const keySecret = process.env.RAZORPAY_KEY_SECRET || functionsEnv.RAZORPAY_KEY_SECRET;

            if (!keyId || !keySecret) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Razorpay credentials not found in functions/.env or environment' }));
              return;
            }

            const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
            const amountInPaise = Math.round(Number(data.amount || 0) * 100);

            const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Basic ${auth}`,
              },
              body: JSON.stringify({
                amount: amountInPaise,
                currency: data.currency || 'INR',
                receipt: String(data.bookingId || 'booking').slice(-40),
                notes: {
                  bookingId: String(data.bookingId || ''),
                },
              }),
            });

            const rzpData = await rzpResponse.json();
            if (!rzpResponse.ok) {
              res.statusCode = rzpResponse.status;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: rzpData?.error?.description || 'Razorpay order creation failed' }));
              return;
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                status: 'success',
                message: 'Razorpay order created',
                orderId: rzpData.id,
                amount: data.amount,
                amountInPaise: rzpData.amount,
                currency: rzpData.currency,
                keyId: keyId,
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
          }
        });
      });

      middlewares.use('/api/verify-razorpay-payment', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });

        req.on('end', async () => {
          try {
            const data = JSON.parse(body || '{}');
            const functionsEnv = loadFunctionsEnv();
            const keySecret = process.env.RAZORPAY_KEY_SECRET || functionsEnv.RAZORPAY_KEY_SECRET;

            if (!keySecret) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Razorpay secret not found in functions/.env or environment' }));
              return;
            }

            const { bookingId, razorpayPaymentId, razorpayOrderId, razorpaySignature } = data;
            if (!bookingId || !razorpayPaymentId) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Missing payment verification data' }));
              return;
            }

            if (razorpayOrderId && razorpaySignature) {
              const crypto = await import('node:crypto');
              const shasum = crypto.createHmac('sha256', keySecret);
              const dataToHash = `${razorpayOrderId}|${razorpayPaymentId}`;
              shasum.update(dataToHash);
              const generatedSignature = shasum.digest('hex');

              if (generatedSignature !== razorpaySignature) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Invalid payment signature' }));
                return;
              }
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                status: 'success',
                message: 'Payment verified successfully',
                bookingId: bookingId,
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
          }
        });
      });

      middlewares.use('/api/request-booking-cancellation', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });

        req.on('end', async () => {
          try {
            const data = JSON.parse(body || '{}');
            const { bookingId, uid, reason, additionalDetails } = data;

            if (!bookingId) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Booking ID is required' }));
              return;
            }

            if (!reason || String(reason).trim().length < 5) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Cancellation reason is mandatory (minimum 5 characters)' }));
              return;
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                status: 'cancellation_requested',
                bookingId,
                cancellation: {
                  status: 'pending',
                  reason: reason.trim(),
                  details: (additionalDetails || '').trim(),
                  requestedAt: new Date().toISOString(),
                  requestedBy: uid || 'user',
                  reviewedAt: null,
                  reviewedBy: null,
                  adminRemarks: null,
                },
                message: 'Your cancellation request has been submitted successfully. Our team will review your request.',
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
          }
        });
      });

      middlewares.use('/api/reject-booking-cancellation', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });

        req.on('end', async () => {
          try {
            const data = JSON.parse(body || '{}');
            const { bookingId, adminRemarks, previousStatus } = data;

            if (!adminRemarks || String(adminRemarks).trim().length === 0) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Admin remarks are mandatory for rejection' }));
              return;
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                status: previousStatus || 'confirmed',
                cancellationStatus: 'rejected',
                bookingId,
                adminRemarks: adminRemarks.trim(),
                message: 'Cancellation request rejected. Booking remains active.',
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
          }
        });
      });
}

function razorpayDevPlugin() {
  return {
    name: 'razorpay-dev-plugin',
    // Hardened: dev middlewares strictly run in local development mode only.
    // Preview server registration removed to prevent preview mode from exposing endpoints or triggering gateway actions.
    configureServer(server) {
      registerDevMiddlewares(server.middlewares);
    },
  };
}

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return;
          if (/\/@firebase\/(app|component|logger|util)\//.test(id)) return "firebase-core";
          if (id.includes("/@firebase/webchannel-wrapper/")) return "webchannel";
          if (id.includes("/@firebase/firestore/")) return "firestore";
          if (id.includes("/@firebase/auth/")) return "firebase-auth";
          if (/\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(id)) return "react";
          if (/\/(framer-motion|motion-dom|motion-utils)\//.test(id)) return "motion";
        },
      },
    },
  },
  plugins: [
    react(),
    razorpayDevPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'maskable-icon-512x512.png'],
      manifest: {
        name: 'Zenera Trips - Outstation Group Travel',
        short_name: 'Zenera',
        description: 'Book reliable outstation trips with Zenera Trips. Tempo Travellers, Buses, SUVs & Sedans with live GPS tracking.',
        theme_color: '#1A1A1A',
        background_color: '#1A1A1A',
        display: 'standalone',
        start_url: '/',
        orientation: 'portrait',
        related_applications: [
          {
            platform: 'play',
            url: 'https://play.google.com/store/apps/details?id=com.zenera.trips',
            id: 'com.zenera.trips',
          },
        ],
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,json}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/__/, /^\/api/, /^\/\.well-known/],
        runtimeCaching: [
          {
            // Google Fonts stylesheets
            urlPattern: /^https:\/\/fonts\.googleapis\.com/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
            },
          },
          {
            // Google Fonts webfont files
            urlPattern: /^https:\/\/fonts\.gstatic\.com/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // NEVER cache Firebase APIs, Auth tokens, Firestore, or Cloud Functions
            urlPattern: /https:\/\/(.*\.cloudfunctions\.net|firestore\.googleapis\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com)/,
            handler: 'NetworkOnly',
          },
          {
            // NEVER cache Razorpay payment endpoints
            urlPattern: /https:\/\/(.*\.razorpay\.com|checkout\.razorpay\.com|api\.razorpay\.com)/,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
});
