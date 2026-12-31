import { defineConfig, loadEnv } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import react from '@vitejs/plugin-react';
import svgr from 'vite-plugin-svgr';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'REACT_APP_');

  // Left unset, react-secure-storage encrypts with a constant published inside
  // its own npm package, identical for every application using the library.
  if (command === 'build' && !env['REACT_APP_SECURE_LOCAL_STORAGE_HASH_KEY']) {
    throw new Error(
      'Missing required environment variable REACT_APP_SECURE_LOCAL_STORAGE_HASH_KEY',
    );
  }

  // Replace react-secure-storage's `process.env` lookup with the key because
  // `process.env` is empty in the browser
  const secureLocalStorageHashKey = {
    'process.env.REACT_APP_SECURE_LOCAL_STORAGE_HASH_KEY': JSON.stringify(
      env['REACT_APP_SECURE_LOCAL_STORAGE_HASH_KEY'] ?? '',
    ),
  };

  return {
    plugins: [
      react({
        babel: {
          plugins: ['babel-plugin-macros'],
        },
      }),
      tsconfigPaths(),
      svgr(),
      nodePolyfills({
        // Whether to polyfill `node:` protocol imports.
        protocolImports: true,
        globals: {
          Buffer: true,
          process: true,
        },
      }),
    ],
    // Add custom env variable prefix configuration
    envPrefix: 'REACT_APP_',
    // In dev Vite converts this `define` into a `process` object that blocks
    // polyfill so we leave `define` empty and define it in optimizeDeps instead
    define: command === 'build' ? secureLocalStorageHashKey : {},
    build: {
      sourcemap: true,
      rollupOptions: {
        output: {
          sourcemap: true,
          sourcemapExcludeSources: false,
        },
      },
    },
    server: {
      port: 3000, // Match CRA's default port
      open: true,
    },
    resolve: {
      // Use tsconfig paths for module resolution
      alias: {
        // Add polyfill aliases
        stream: 'stream-browserify',
        crypto: 'crypto-browserify',
      },
      dedupe: ['react', 'react-dom', 'redux', '@reduxjs/toolkit'],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        '@reduxjs/toolkit',
        'react-window',
        'react-virtualized-auto-sizer',
      ],
      exclude: [],
      esbuildOptions: {
        // Node.js global to browser globalThis
        define: {
          global: 'globalThis',
          ...secureLocalStorageHashKey,
        },
      },
    },
    ssr: {
      noExternal: ['react-window', 'react-virtualized-auto-sizer'],
    },
  };
});
