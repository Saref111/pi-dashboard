# Pi Dashboard

Дашборд самохостед сервісів на Raspberry Pi. Бекенд (TypeScript, нативний
`node:http`, без фреймворків) парсить конфіги nginx з `/etc/nginx/sites-enabled/`
і віддає список сервісів через `GET /api/services`. Фронтенд — статичний
vanilla JS/HTML/CSS у `/public`.

## Структура

```
pi-dashboard/
├── index.ts              # HTTP сервер (node:http)
├── src/nginxParser.ts    # парсинг nginx конфігів
├── src/staticServer.ts   # роздача статики з /public
├── public/
│   ├── index.html
│   ├── css/style.css
│   └── js/
│       ├── api.js        # fetch до /api/services
│       └── render.js      # рендер карток (тут заміна на three.js)
├── .env                  # локальний конфіг (не в git)
└── .env.example
```

## Конфіг (.env)

```
EXTERNAL_IP=<your.external.ip>
PORT=4000
NGINX_SITES_DIR=/etc/nginx/sites-enabled
DASHBOARD_SERVER_NAME=home.pi
```

## Локальний запуск

```bash
npm install
npm start
```

Відкрити http://localhost:4000

## Деплой на Raspberry Pi

1. Скопіювати проєкт у `/home/rpi/pi-dashboard`
2. Встановити залежності:

   ```bash
   cd /home/rpi/pi-dashboard
   npm install
   ```

3. Створити `.env` (на основі `.env.example`) з реальними значеннями
   (`EXTERNAL_IP`, `PORT`, шлях до `NGINX_SITES_DIR`).

4. Запустити через pm2 (з інтерпретатором tsx, без окремого кроку збірки):

   ```bash
   pm2 start --interpreter tsx index.ts --name pi-dashboard
   pm2 save
   ```

5. Додати конфіг nginx для `home.pi` (`/etc/nginx/sites-enabled/home.pi`):

   ```nginx
   server {
       listen 80;
       server_name home.pi;

       location / {
           proxy_pass http://localhost:4000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   ```

6. Перезавантажити nginx:

   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```

Дашборд (`home.pi`) автоматично виключається зі списку сервісів
(`DASHBOARD_SERVER_NAME` в `.env`).

## Перехід на three.js

Бекенд не змінюється — лишається JSON API. Замінюється тільки `/public`:
`api.js` можна лишити як є (контракт `/api/services` не змінюється),
`render.js` замінюється на three.js-сцену. Для збірки three.js варто
перевести фронтенд на Vite + TS.
