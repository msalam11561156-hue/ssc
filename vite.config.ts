import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

function oklchToSrgbCss(lRaw: string, cRaw: string, hRaw: string, alphaRaw?: string): string {
  const L = lRaw.endsWith('%') ? parseFloat(lRaw) / 100 : parseFloat(lRaw);
  const C = parseFloat(cRaw);
  const H = hRaw === 'none' ? 0 : parseFloat(hRaw);
  const hRad = (H * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  const toSrgb = (v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  };
  const r = Math.round(toSrgb(rLin) * 255);
  const g = Math.round(toSrgb(gLin) * 255);
  const bl = Math.round(toSrgb(bLin) * 255);
  if (alphaRaw !== undefined && alphaRaw.trim() !== '') {
    const cleanAlpha = alphaRaw.trim();
    const alphaNum = cleanAlpha.endsWith('%') ? parseFloat(cleanAlpha) / 100 : parseFloat(cleanAlpha);
    if (!Number.isNaN(alphaNum) && alphaNum < 1) {
      return `rgba(${r}, ${g}, ${bl}, ${Number(alphaNum.toFixed(4))})`;
    }
  }
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

function oklabToSrgbCss(lRaw: string, aRaw: string, bRaw: string, alphaRaw?: string): string {
  const L = lRaw.endsWith('%') ? parseFloat(lRaw) / 100 : parseFloat(lRaw);
  const a = aRaw === 'none' ? 0 : (aRaw.endsWith('%') ? parseFloat(aRaw) * 0.004 : parseFloat(aRaw));
  const b = bRaw === 'none' ? 0 : (bRaw.endsWith('%') ? parseFloat(bRaw) * 0.004 : parseFloat(bRaw));
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  const toSrgb = (v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  };
  const r = Math.round(toSrgb(rLin) * 255);
  const g = Math.round(toSrgb(gLin) * 255);
  const bl = Math.round(toSrgb(bLin) * 255);
  if (alphaRaw !== undefined && alphaRaw.trim() !== '') {
    const cleanAlpha = alphaRaw.trim();
    const alphaNum = cleanAlpha.endsWith('%') ? parseFloat(cleanAlpha) / 100 : parseFloat(cleanAlpha);
    if (!Number.isNaN(alphaNum) && alphaNum < 1) {
      return `rgba(${r}, ${g}, ${bl}, ${Number(alphaNum.toFixed(4))})`;
    }
  }
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

function sanitizeCssForLegacyBrowsers(css: string): string {
  // 1. Strip CSS Color 4 gradient interpolation syntax (`in oklab`, `in oklch`, etc.)
  // which causes Chrome 109 (Windows 7) and older browsers to reject the entire gradient.
  let out = css.replace(
    /(--tw-gradient-position\s*:[^;}]*?)\s+in\s+(?:oklab|oklch|lab|lch|srgb(?:-linear)?|hsl|hwb|xyz(?:-d(?:50|65))?)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?/gi,
    '$1'
  );
  out = out.replace(
    /((?:repeating-)?(?:linear|radial|conic)-gradient\([^;{}]*?)\s+in\s+(?:oklab|oklch|lab|lch|srgb(?:-linear)?|hsl|hwb|xyz(?:-d(?:50|65))?)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?/gi,
    '$1'
  );

  // 2. Convert any remaining oklch(...) / oklab(...) color expressions to sRGB HEX / rgba()
  out = out.replace(/oklch\(\s*([^\s/)]+)\s+([^\s/)]+)\s+([^\s/)]+)(?:\s*\/\s*([^)]+))?\s*\)/gi, (_m, l, c, h, a) =>
    oklchToSrgbCss(l, c, h, a)
  );
  out = out.replace(/oklab\(\s*([^\s/)]+)\s+([^\s/)]+)\s+([^\s/)]+)(?:\s*\/\s*([^)]+))?\s*\)/gi, (_m, l, a, b, alpha) =>
    oklabToSrgbCss(l, a, b, alpha)
  );

  return out;
}

function legacyBrowserCssCompatPlugin(): Plugin {
  return {
    name: 'legacy-browser-css-compat',
    transform(code, id) {
      const cleanId = id.split('?')[0];
      if (!cleanId.endsWith('.css') && !id.includes('&lang.css')) {
        return null;
      }
      const transformed = sanitizeCssForLegacyBrowsers(code);
      if (transformed === code) return null;
      return { code: transformed, map: null };
    },
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (!fileName.endsWith('.css')) continue;
        const asset = bundle[fileName];
        if (asset.type === 'asset' && typeof asset.source === 'string') {
          asset.source = sanitizeCssForLegacyBrowsers(asset.source);
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    assetsInclude: ['**/*.jfif'],
    plugins: [
      react(), 
      tailwindcss(),
      legacyBrowserCssCompatPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        includeAssets: [
          'favicon.ico', 
          'appicon.ico', 
          'apple-touch-icon.png', 
          'favicon.svg', 
          'pwa-32x32.png',
          'pwa-48x48.png',
          'pwa-96x96.png',
          'pwa-192x192.png', 
          'pwa-256x256.png',
          'pwa-512x512.png', 
          'pwa-maskable-512x512.png', 
          'brand_shield.png',
          'assets/aistudio/Screenshot_1_33782f4f.jpg',
          'assets/aistudio/1234_fe7474fc.jpg',
          'assets/aistudio/Screenshot_39_f29a76cd.jpg',
          'assets/aistudio/Screenshot_17_c02a8e5f.jpg',
          'docs/control-work-guide.pdf',
          'sounds/click.wav'
        ],
        manifest: {
          id: '/',
          name: 'Smart Control',
          short_name: 'SmartControl',
          description: 'نظام متكامل لإدارة شيتات الكنترول المدرسي، درجات الطلاب، والنسخ الاحتياطية يعمل بالكامل حتى بدون إنترنت.',
          theme_color: '#059669',
          background_color: '#0f172a',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-48x48.png',
              sizes: '48x48',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-96x96.png',
              sizes: '96x96',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-256x256.png',
              sizes: '256x256',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api/],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,jpg,jpeg,gif,webp,jfif,wav}'],
          globIgnores: ['assets/aistudio/**'],
          maximumFileSizeToCacheInBytes: 25 * 1024 * 1024,
          runtimeCaching: [
            {
              // Local static scripts, CSS stylesheets and workers (including dev modules & dynamic screen chunks)
              urlPattern: ({ url, request }) =>
                url.origin === self.location.origin &&
                !url.pathname.startsWith('/api/') &&
                (request.destination === 'script' ||
                  request.destination === 'style' ||
                  request.destination === 'worker'),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'app-static-assets',
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Images and Media (including sounds and local assets)
              urlPattern: ({ url, request }) =>
                url.origin === self.location.origin &&
                (request.destination === 'image' ||
                  request.destination === 'audio'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'app-media-cache',
                expiration: {
                  maxEntries: 160,
                  maxAgeSeconds: 60 * 60 * 24 * 60, // 60 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Google Fonts Stylesheets
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Google Fonts Webfonts
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 15,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            'vendor-motion': ['motion'],
            'vendor-xlsx': ['xlsx'],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: false,
      // Disable file watching to save CPU and speed up cold startup when HMR is disabled.
      watch: null,
    },
  };
});
