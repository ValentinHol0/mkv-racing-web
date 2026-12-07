// MKV Racing REST API. Запуск: npm run server → http://localhost:4000/api/v1
// Документація API (Swagger UI): http://localhost:4000/api/docs
import { config } from './config.js';
import { createStore } from './store.js';
import { createApp } from './app.js';

const store = createStore(config.dbFile);
const app = createApp({ store, config });

app.listen(config.port, () => {
  console.info(`MKV Racing API → http://localhost:${config.port}/api/v1`);
  console.info(`API docs      → http://localhost:${config.port}/api/docs`);
});
