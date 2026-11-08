import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';

function loadFunctionsEnv() {
  const envPath = path.resolve(__dirname, 'functions', '.env');
  const envVars = {};
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx !== -1) {
          const key = trimmed.slice(0, eqIdx).trim();
          const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
          if (key) envVars[key] = val;
        }
      }
    }
  }
  return envVars;
}

function razorpayDevPlugin() {
  return {
    name: 'razorpay-dev-plugin',
    configureServer(server) {
      server.middlewares.use('/api/create-razorpay-order', async (req, res) => {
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

      server.middlewares.use('/api/verify-razorpay-payment', async (req, res) => {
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
            if (!bookingId || !razorpayPaymentId || !razorpaySignature) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Missing payment verification data' }));
              return;
            }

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

      server.middlewares.use('/api/cancel-booking', async (req, res) => {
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
            const { bookingId, reason, additionalDetails, paymentId, refundAmount } = data;

            if (!bookingId) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Booking ID is required' }));
              return;
            }

            const functionsEnv = loadFunctionsEnv();
            const keyId = process.env.RAZORPAY_KEY_ID || functionsEnv.RAZORPAY_KEY_ID;
            const keySecret = process.env.RAZORPAY_KEY_SECRET || functionsEnv.RAZORPAY_KEY_SECRET;

            let refundStatus = Number(refundAmount) > 0 ? 'processing' : 'not_applicable';
            let refundId = null;

            if (paymentId && Number(refundAmount) > 0 && keyId && keySecret) {
              try {
                const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
                const refundRes = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Basic ${auth}`,
                  },
                  body: JSON.stringify({
                    amount: Math.round(Number(refundAmount) * 100),
                    notes: {
                      bookingId: String(bookingId),
                      reason: reason || 'Change in travel plans',
                    },
                  }),
                });

                if (refundRes.ok) {
                  const refundData = await refundRes.json();
                  refundId = refundData.id;
                  refundStatus = 'completed';
                }
              } catch (_) {}
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                message: 'Booking cancelled successfully.',
                bookingId: bookingId,
                refundAmount: refundAmount || 0,
                deductionAmount: data.deductionAmount || 0,
                deductionReason: data.deductionReason || 'Cancellation policy applied',
                refundStatus: refundStatus,
                refundId: refundId,
                cancellationBracket: data.cancellationBracket || '',
                cancellationReason: reason || 'Change in travel plans',
                cancellationDetails: additionalDetails || '',
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
          }
        });
      });

      server.middlewares.use('/api/request-booking-cancellation', async (req, res) => {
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

      server.middlewares.use('/api/approve-booking-cancellation', async (req, res) => {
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
            const { bookingId, paymentId, refundAmount } = data;

            const functionsEnv = loadFunctionsEnv();
            const keyId = process.env.RAZORPAY_KEY_ID || functionsEnv.RAZORPAY_KEY_ID;
            const keySecret = process.env.RAZORPAY_KEY_SECRET || functionsEnv.RAZORPAY_KEY_SECRET;

            let refundStatus = Number(refundAmount) > 0 ? 'processing' : 'not_applicable';
            let refundId = null;

            if (paymentId && Number(refundAmount) > 0 && keyId && keySecret) {
              try {
                const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
                const refundRes = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Basic ${auth}`,
                  },
                  body: JSON.stringify({
                    amount: Math.round(Number(refundAmount) * 100),
                    notes: {
                      bookingId: String(bookingId),
                      action: 'admin_approved_cancellation',
                    },
                  }),
                });

                if (refundRes.ok) {
                  const refundData = await refundRes.json();
                  refundId = refundData.id;
                  refundStatus = 'completed';
                }
              } catch (_) {}
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                status: 'cancelled',
                cancellationStatus: 'approved',
                bookingId,
                refundAmount: refundAmount || 0,
                refundStatus,
                refundId,
                message: 'Cancellation request approved successfully.',
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
          }
        });
      });

      server.middlewares.use('/api/reject-booking-cancellation', async (req, res) => {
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
    },
  };
}

export default defineConfig({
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
        navigateFallbackDenylist: [/^\/__/, /^\/api/],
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
