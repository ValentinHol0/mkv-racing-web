import { defineConfig } from 'cypress';
import istanbul from 'vite-plugin-istanbul';
import codeCoverageTask from '@cypress/code-coverage/task.js';
import viteConfig from './vite.config.js';

// Конфігурація Vite для компонентних тестів:
//  - istanbul інструментує код src/ для звіту покриття (вимкнути: CYPRESS_COVERAGE=false);
//  - без проксі /api: компонентні тести ніколи не звертаються до справжнього API,
//    усі відповіді підміняються через cy.intercept;
//  - окремий порт, щоб не заважати `npm run dev` на 5173.
const componentViteConfig = {
  ...viteConfig,
  server: { port: 5190 },
  plugins: [
    ...viteConfig.plugins,
    istanbul({
      include: 'src/**',
      exclude: ['node_modules', 'cypress', 'src/main.jsx'],
      extension: ['.js', '.jsx'],
      cypress: true,
    }),
  ],
};

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: 'cypress/support/e2e.js',
    viewportWidth: 1280,
    viewportHeight: 720,
    video: false,
    screenshotOnRunFailure: false,
  },
  component: {
    devServer: {
      framework: 'react',
      bundler: 'vite',
      viteConfig: componentViteConfig,
    },
    specPattern: 'cypress/component/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: 'cypress/support/component.jsx',
    indexHtmlFile: 'cypress/support/component-index.html',
    viewportWidth: 1280,
    viewportHeight: 800,
    video: false,
    screenshotOnRunFailure: false,
    setupNodeEvents(on, config) {
      codeCoverageTask(on, config);
      return config;
    },
  },
});
