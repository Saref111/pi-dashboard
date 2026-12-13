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
HOST_NAME=raspberrypi
REMOTE_EXTERNAL_IPS=192.168.1.50=100.64.0.2
REMOTE_HOST_NAMES=192.168.1.50=desktop
```

### Сервіси на інших машинах

Якщо nginx на Pi проксує сервіс на іншу машину (`proxy_pass http://192.168.1.50:8001`),
він теж з'являється на дашборді з міткою машини (`REMOTE_HOST_NAMES`).
Кнопка «Зовні» веде:

- на `EXTERNAL_IP:порт`, якщо nginx на Pi сам слухає цей порт і проксує його туди ж;
- інакше — напряму на машину: `REMOTE_EXTERNAL_IPS` (наприклад, її Tailscale IP), або на LAN IP, якщо мапи немає.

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
