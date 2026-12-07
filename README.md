# 🏎️ MKV Racing — Web Infrastructure & Telemetry Hub

## 📌 Огляд проєкту

**MKV Racing** — це спеціалізована веб-платформа та супутній серверний хаб, розроблений для поціновувачів реалістичного автосимулятора **Assetto Corsa** (локації _Shuto Revival Project_ та _Georgia Tbilisi_).

Платформа вирішує ключову проблему симрейсингу: усуває складність ручного пошуку серверів та синхронізації модифікацій завдяки:

- 🚀 **Однокліковому підключенню** через браузерний протокол `acmanager://`.
- 🔍 **Автоматичній валідації хеш-сум модів (SHA-256)**, що виключає помилки `Checksum Mismatch`.
- 📡 **Живій телеметрії в реальному часі** (WebSocket радар трафіку, погода Pure 3.10, пінг, стан слотів).
- 🏎️ **3D-гаражу болідів** із селектором фірмових ліврей та технічними паспортами (Toyota Supra MKV, Audi R8 V10, Porsche 911 GT3 RS, BMW M5 CS тощо).
- 🔐 **Автентифікації пілотів** через **Steam OpenID 2.0 SSO** (підтвердження SteamID64 та ліцензійних DLC) або внутрішній токен водія.

---

## 🎨 Дизайн-система та інтерфейсні сторінки

Дизайн розроблено у середовищі **Figma** відповідно до концепції **Dark Racing UI**:

- **Основні кольори:** Deep Cyber Slate (`#12161E`), Dark Cobalt Surface (`#181D26`), Crimson Racing Red (`#E63946`), Emerald Telemetry (`#10B981`), Cyan Glow (`#06B6D4`).
- **Шрифти:** `Inter` (інтерфейсні тексти), `Rajdhani` (спортивні показники, швидкість, потужність), `JetBrains Mono` (телеметрія, консольні логи).

### 🖥️ Представлені сторінки веб-застосунку:

1. **Головна панель (Dashboard):** Картки серверів, віджет погоди Shuto Weather, живий міні-радар траси, графіки навантаження, лідерборд.
2. **Серверна інфраструктура (Servers):** Каталог кластерів, фільтрація за регіонами (Japan/Georgia), параметри мережевого баббла (300 м), tick rate (40/30 Hz).
3. **Віртуальний 3D-гараж (Garage):** Виставковий бокс, селектор болідів, технічні характеристики (HP, Nm, 0-100), перевірка цілісності модифікацій.
4. **Аналітика та телеметрія (Statistics):** KPI сесій, секторний таймінг Shuto C1, графіки швидкості кола та бічного прискорення (Lateral G).
5. **Особистий кабінет пілота (Profile):** Driver Level 42 Pro Tier, рейтинги надійності (Safety 98.4%, Pace 94.2), пробіг автопарку, нагороди.
6. **Консоль системних логів (Logs):** Пряма трансляція подій ядра сервера, рівні логів Info/Warn/Checksum, ресурси сервера (CPU 18.2%, RAM 12.6/32 GB).
7. **Модуль авторизації (Auth Modal):** Автентифікація через Steam OpenID SSO з верифікацією DLC або за внутрішнім токеном водія.

Всі графічні макети доступні у директорії [`assets/mockups/`](./assets/mockups/).

---

## 🚀 Запуск (Лаб. 6: бізнес-логіка та REST API)

```bash
npm install
npm run server     # MKV API → http://localhost:4000/api/v1
npm run dev        # React-клієнт → http://localhost:5173 (проксі /api → :4000)
npm run test:api   # тести бізнес-логіки (node:test)
```

Демо-акаунт пілота: кнопка **Use Demo Credentials** на сторінці `/login`
(`pilot@mkvracing.com`, ліцензія PRO). Дані API зберігаються у `server/db.json` (створюється з seed-даних, не комітиться).

| Хук                                                                                                                                                         | Призначення                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `useFetch(url, { params, pollInterval })`                                                                                                                   | GET: `data / error / loading / refetch`, скасування через `AbortController`, polling         |
| `useMutation(url, { method, onSuccess })`                                                                                                                   | POST/PUT/DELETE: `mutate(vars)`, `loading / error / data / reset`                            |
| `useAuth()` / `useAuthBootstrap()`                                                                                                                          | Вхід (email/callsign), Steam OpenID, реєстрація, вихід, відновлення сесії, автологаут на 401 |
| `useServers`, `useServer`, `useCars`, `useSelectCar`, `useVerifyChecksum`, `useJoinServer`, `useLeaderboard`, `useSubmitLap`, `useMyStats`, `useServerLogs` | Доменні хуки поверх базових                                                                  |

---

## 🔐 Лаб. 7: власний API на Node.js / Express

- Документація API (Swagger UI): http://localhost:4000/api/docs, специфікація OpenAPI — `/api/v1/openapi.json`.
- Авторизація: JWT access token (15 хв, лише в пам'яті клієнта) + refresh token у httpOnly cookie (7 днів, ротація, виявлення повторного використання). axios-interceptor на 401 тихо оновлює сесію і повторює запит.
- Валідація запитів (zod), helmet, CORS, обмеження спроб входу, єдиний формат помилок `{ code, message, fields }`.
- Налаштування — змінні оточення, приклад у `.env.example`.
- `npm run test:api` — 23 тести: бізнес-логіка + інтеграційні тести HTTP API (supertest).

```text
server/
├── index.js          # запуск (listen)
├── app.js            # createApp(): middleware і маршрути
├── config.js         # змінні оточення
├── store.js          # JSON-сховище (db.json) з seed-даними
├── auth/             # паролі (scrypt), токени (JWT + refresh)
├── middleware/       # requireAuth, validate (zod), помилки, rate limit
├── routes/           # auth, catalog, racing, logs
├── schemas.js        # схеми запитів
├── openapi.js        # документація OpenAPI 3
├── logic.js          # бізнес-правила (Лаб. 6)
└── *.test.js         # тести
```

---

## 🧪 Лаб. 8: компонентні тести Cypress з покриттям коду

```bash
npm test                # усі компонентні тести (Cypress, headless)
npm run test:coverage   # тести + підсумок покриття; HTML-звіт: coverage/index.html
npx cypress open --component   # інтерактивний режим
```

- Тести є для кожного компонента (`cypress/component/` повторює структуру `src/`), а також для хуків, `apiClient` і `utils/racing.js`.
- Відповіді API підміняються через `cy.intercept` даними з `cypress/fixtures/api/` (знятими зі справжнього сервера); запит без підміни отримує 503, тому тести не залежать від запущеного API.
- Покриття збирає `vite-plugin-istanbul` + `@cypress/code-coverage`, звіт будує `nyc` (налаштування — `.nycrc.json`).

---

## 🛠️ Запланований стек реалізації (до кінця семестру на React)

- **Frontend:** React 18, Vite 5, Pure CSS Modules (без CSS-фреймворків), React Router v6.
- **State Management:** Zustand / React Context API.
- **Icons & Graphics:** Lucide React, Three.js / Canvas (для 3D-моделей авто), Recharts (для телеметрії).
- **Networking:** axios (interceptors) + власні хуки `useFetch` / `useMutation`, REST API на Express.

---

## 📂 Структура репозиторію

```text
mkv-racing-web/
├── assets/
│   └── mockups/              # Графічні макети у високій роздільній здатності (PNG/JPEG)
├── design/                   # Специфікації дизайн-системи, палітри та токенів
├── docs/                     # Архітектурний опис, мережеві протоколи телеметрії
├── src/
│   └── components/           # Скелет компонентів майбутнього React-застосунку
├── .gitignore                # Файл виключень Git
├── package.json              # Конфігурація залежностей проєкту
└── README.md                 # Документація репозиторію
```

---

## 👥 Рецензенти (Reviewers)

- **@romanbuchuk** — Керівник та основний рецензент лабораторних робіт
- **Викладач кафедри ПЗС** — Оцінювання курсу
