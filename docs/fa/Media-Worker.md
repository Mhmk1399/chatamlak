# ورکر مدیا (Media Worker)

پلتفرم گفتگوی اوج ملک شامل یک میکروسرویس اختصاصی، سبک و مبتنی بر HTTP Push به نام **Media Worker** (در مسیر `worker/`) است که برای انتقال بار پردازشی سنگین ترنسکد ویدیو، بهینه سازی Faststart، استخراج تصویر thumbnail و استخراج متادیتای رسانه از سرور اصلی چت طراحی شده است. این سرویس پایگاه‌داده ندارد، اما صف کار پذیرفته‌شده در حافظه process است و در restart ورکر ماندگار نیست.

چه این سرویس به عنوان یک پردازش پس زمینه داخلی اجرا شود و چه به عنوان یک میکروسرویس مستقل ابری روی سرورها یا کانتینرهای جداگانه مستقر گردد، Media Worker تضمین میکند که پردازش فایل های رسانه ای با سرعت و اطمینان بالا بدون افت کارایی سرور اصلی چت انجام پذیرد.

## بررسی اجمالی و قابلیت های کلیدی

- **بدون حالت و مستقل از پایگاه داده (Database-Agnostic)**: سرویس Media Worker هیچ اتصال مستقیمی به MongoDB ندارد. تمامی ارتباطات با سرور گفتگوی اوج ملک از طریق Endpointهای HTTP REST (مانند `POST /transcode`) و فراخوانی Webhook صورت میگیرد (`POST /api/uploads/webhook/processed`). به‌روزرسانی متادیتای MongoDB پس از callback، بر عهدهٔ برنامهٔ اصلی است.
- **پشتیبانی از دو موتور ذخیره سازی**: پشتیبانی بومی هم از ذخیره سازی دیسک محلی (`STORAGE_DRIVER=local`) و هم از ذخیره سازی ابری سازگار با S3 (`STORAGE_DRIVER=remote` مانند Cloudflare R2، AWS S3، MinIO، ArvanCloud، Wasabi و غیره).
- **ترنسکد هوشمند ویدیو**:
  - بررسی و اندازه گیری خودکار فرمت ویدیو، کدک ها، ابعاد و مدت زمان با استفاده از `ffprobe`.
  - تبدیل فرمت های ناسازگار یا با بیتریت بالا (مانند MKV، AVI، WebM، HEVC، ProRes و غیره) به فرمت ویدیویی استاندارد وب H.264 همراه با صدای AAC (با پسوند `.mp4`).
  - **بهینه سازی هوشمند Faststart**: چنانچه ویدیوی آپلودشده از پیش سازگار با وب باشد (H.264/AAC با پیکسل فرمت `yuv420p` در کانتینر MP4)، فرآیند سنگین تبدیل مجدد کدک رد شده و تنها فلگ Faststart اعمال میشود (`-movflags +faststart`) تا ویدیو بلافاصله در مرورگر کاربران بدون نیاز به بافر کامل پخش شود.
- **استخراج تصویر thumbnail**: استخراج خودکار تصویر JPEG با کیفیت بالا (`<storageKey>-thumb.jpg`) از ثانیه های اولیه ویدیو برای نمایش پیش نمایش در چت.
- **استخراج متادیتا**: اندازه گیری ابعاد دقیق (عرض و ارتفاع) و مدت زمان بر حسب ثانیه و گزارش آن به سرور گفتگوی اوج ملک جهت رندر فوری کادر پیام در کلاینت ها.
- **پاکسازی فایل های زائد (Orphan Cleanup)**: پس از تکمیل موفقیت آمیز ترنسکد، ورکر فایل ویدیویی خام اولیه را از ذخیره سازی ابری حذف میکند تا از اشغال فضای تکراری جلوگیری شود.
- **رمزنگاری لایه اپلیکیشن (Envelope Encryption)**: در صورت فعال بودن رمزنگاری فایل ها در وضعیت سکون (`STORAGE_ENCRYPTION_MODE=local`)، ورکر فایل رمزگذاری شده را در حافظه با `STORAGE_ENCRYPTION_KEY` رمزگشایی کرده، عملیات پردازش را انجام داده و خروجی را پیش از ذخیره سازی مجدداً رمزنگاری میکند.
- **Webhook با تلاش مجدد**: ورکر پس از پردازش، نتیجه را با Exponential Backoff تا ۵ مرتبه به سرور گزارش می‌دهد. این retry قطعی کوتاه شبکه را تحمل می‌کند، اما outbox ماندگار نیست و restart ورکر را پوشش نمی‌دهد.

## معماری و جریان کاری (Architecture & Workflow)

```
┌──────────────┐     1. Upload (Presigned / Multipart)    ┌──────────────────────┐
│  Web / App   │ ───────────────────────────────────────> │ S3 / R2 / Local Disk │
│    Client    │                                          └──────────────────────┘
└──────┬───────┘                                                     ▲
       │                                                             │
       │ 2. Notify Server                                            │ 4. Read raw /
       ▼                                                             │    Upload processed /
┌──────────────┐          3. POST /transcode              ┌──────────┴──────────┐
│   گفتگوی اوج ملک   │ ───────────────────────────────────────> │ گفتگوی اوج ملک Media Worker│
│   Backend    │ <─────────────────────────────────────── │    (HTTP Push)       │
└──────────────┘        5. POST /api/uploads/webhook/     └─────────────────────┘
                                processed (with retries)
```

### مراحل اجرا

1. **آپلود مدیا**: کلاینت فایل ویدیویی را به طور مستقیم یا با Presigned URL روی فضای ابری یا دیسک محلی بارگذاری میکند.
2. **ارسال کار به ورکر (Dispatch)**: سرور گفتگوی اوج ملک یک درخواست `POST /transcode` حاوی شناسه فایل، کلید ذخیره سازی، نوع رمزنگاری و نشانی های Callback به ورکر مدیا ارسال میکند.
3. **پذیرش و صف‌بندی**: ورکر فقط پس از پذیرش کار در صف محدود، `202 Accepted` می‌دهد. صف پر پاسخ `503` همراه `Retry-After` دارد؛ concurrency و عمق انتظار هر دو محدودند. پذیرش به معنی persistence ماندگار نیست: restart کارهای صف/درحال‌اجرا را از بین می‌برد، بنابراین server باید state لازم برای reconciliation یا retry را نگه دارد.
4. **پردازش**: ورکر فایل را دریافت کرده، در صورت لزوم رمزگشایی نموده، کدک ها را بررسی میکند، ترنسکد یا Faststart را از طریق FFmpeg انجام داده و تصویر thumbnail را تولید می نماید.
5. **ارسال گزارش با Webhook**: ورکر وضعیت `ready`، ابعاد، مدت زمان و کلیدهای فایل های جدید را به Endpoint سرور (`POST /api/uploads/webhook/processed`) گزارش میدهد.
6. **پخش زنده تغییرات**: سرور گفتگوی اوج ملک رکورد فایل را در پایگاه داده به روزرسانی کرده و رویداد را به صورت زنده از طریق SSE/WebSocket به تمامی کاربران چت ارسال میکند.

## حالت های پردازش مدیا (`STORAGE_PROCESSING_MODE`)

نحوه هدایت و پردازش فایل های رسانه ای از طریق متغیر `STORAGE_PROCESSING_MODE` تعیین میشود:

| حالت | عملکرد |
|---|---|
| `auto` (پیشفرض) | **ارسال به ورکر ریموت با تلاش مجدد و بازگشت به ورکر محلی.** در این حالت، گفتگوی اوج ملک ابتدا کار را به ورکر ریموت (`WORKER_URL`) میفرستد و در صورت بروز خطا تا سقف `STORAGE_PROCESSING_TIMEOUT_MS` تلاش مجدد میکند. در محیط های Docker و استاندارد، سرور گفتگوی اوج ملک ورکر محلی (`http://127.0.0.1:WORKER_PORT`) را نیز به عنوان پروسه فرزند مدیریت میکند تا در صورت عدم تنظیم یا اتمام مهلت زمانی ورکر ریموت، پردازش بدون وقفه به صورت محلی انجام گیرد. |
| `local` | **پردازش کاملاً محلی.** تمامی درخواست های ترنسکد فقط به ورکر محلی مستقر روی `http://127.0.0.1:WORKER_PORT` ارسال میشوند و هیچ ورکر ریموتی فراخوانی نمیشود. پروسه فرزند ورکر محلی در زمان شروع به طور خودکار اجرا میگردد. |
| `remote` | **پردازش کاملاً ریموت.** کارها فقط به ورکر ریموت (`WORKER_URL`) ارسال میشوند و تلاش مجدد تا سقف `STORAGE_PROCESSING_TIMEOUT_MS` بدون بازگشت به ورکر محلی انجام میگیرد. هیچ ورکر محلی در سرور اجرا یا مانیتور نمیگردد. این حالت برای استقرارهای ابری سبک (Serverless / PaaS) جهت کاهش بار سرور اصلی بسیار مناسب است. |

## متغیرهای محیطی

### تنظیمات ورکر مدیا (Media Worker)

این متغیرها در محیط اجرای ورکر (فایل `.env` در مسیر `worker/` یا متغیرهای کانتینر) تنظیم میشوند:

| متغیر | نوع | پیشفرض | توضیح |
|---|---|---:|---|
| `WORKER_PORT` | `integer` | `8080` | پورت HTTP که ورکر روی آن به درخواست ها گوش میدهد. |
| `WORKER_CONCURRENCY` | `integer` | `2` | حداکثر تعداد پردازش های ویدیویی همزمان FFmpeg. |
| `WORKER_MAX_QUEUE_DEPTH` | `integer` | `32` | حداکثر کار منتظر (سقف کد 1–256). صف پر `503` می‌دهد. |
| `WORKER_MAX_INPUT_BYTES` | `integer` | `78643200` | حداکثر byte دریافت/پردازش؛ stream در سقف متوقف می‌شود. |
| `WORKER_FETCH_TIMEOUT_MS` | `integer` | `300000` | timeout هر fetch ورکر (محدود به ۵ ثانیه تا ۱۰ دقیقه). |
| `WORKER_ALLOWED_URL_ORIGINS` | origin CSV | `""` | origin صریح برای URL خصوصی/HTTP. endpoint متادیتا، IP رزروشده/خصوصی غیر-loopback، scheme ناامن و credential URL پیش‌فرض رد می‌شود؛ loopback برای جریان worker محلی مجاز می‌ماند. |
| `WEBHOOK_SECRET` | `string` | `""` | secret مشترک dispatch/callback (`x-ouj-chat-webhook-secret`). باید با Chat یکسان باشد. worker مجزا با secret خالی `503` می‌دهد. |
| `STORAGE_DRIVER` | `string` | `local` | درایور ذخیره سازی (`local` برای دیسک محلی یا `remote` / `s3` برای ذخیره سازی ابری). |
| `DATA_DIR` | `string` | `/opt/ouj-chat/data` | مسیر دایرکتوری داده محلی (هنگام استفاده از `STORAGE_DRIVER=local`). |
| `STORAGE_BUCKET` | `string` | `""` | نام باکت ذخیره سازی S3 / R2. |
| `STORAGE_ENDPOINT` | `string` | `""` | نشانی URL سرویس ذخیره سازی ابری (مانند `https://<account-id>.r2.cloudflarestorage.com`). |
| `STORAGE_REGION` | `string` | `auto` | منطقه جغرافیایی باکت (مانند `us-east-1` یا `auto`). |
| `STORAGE_ACCESS_KEY_ID` | `string` | `""` | کلید دسترسی (Access Key) باکت. |
| `STORAGE_SECRET_ACCESS_KEY` | `string` | `""` | کلید مخفی (Secret Key) باکت. |
| `STORAGE_FORCE_PATH_STYLE` | `boolean` | `true` | فعال سازی ساختار آدرس دهی Path-Style. برای Cloudflare R2، MinIO، ArvanCloud و Wasabi توصیه میشود. |
| `STORAGE_ENCRYPTION_KEY` | `string` | `""` | *(اختیاری)* کلید رمزنگاری متقارن لایه اپلیکیشن در صورت فعال بودن `STORAGE_ENCRYPTION_MODE=local`. |

### تنظیمات سرور گفتگوی اوج ملک

این متغیرها در فایل `.env` سرور اصلی گفتگوی اوج ملک پیکربندی میشوند:

| متغیر | نوع | پیشفرض | توضیح |
|---|---|---:|---|
| `WORKER_URL` | `string` | `""` | نشانی URL پایه ورکر ریموت برای ترنسکد با HTTP Push (مثلاً `https://media-worker.example.com`). نام جایگزین: `MEDIA_WORKER_URL`. |
| `WORKER_PORT` | `integer` | `8080` | پورت ورکر محلی. گفتگوی اوج ملک از این پورت برای ساخت نشانی `http://127.0.0.1:WORKER_PORT` استفاده میکند. |
| `STORAGE_PROCESSING_MODE` | `string` | `auto` | استراتژی پردازش رسانه (`auto`، `local` یا `remote`). |
| `STORAGE_PROCESSING_TIMEOUT_MS` | `integer` | `120000` | مهلت زمانی تلاش مجدد به میلی ثانیه برای ارسال به ورکر ریموت پیش از انتقال به پردازش محلی در حالت `auto` یا عدم موفقیت در حالت `remote`. |
| `WEBHOOK_URL` | `string` | `""` | نشانی عمومی فراخوانی Webhook سرور گفتگوی اوج ملک که به ورکر ارسال میشود (مثلاً `https://ouj-chat.example.com/api/uploads/webhook/processed`). نام جایگزین: `WEBHOOK_CALLBACK_URL`. |
| `WEBHOOK_SECRET` | `string` | مدیریت deployment | secret مشترک dispatch/callback. مقدار تصادفی و پرآنتروپی یکسان باید به server و worker برسد؛ به مقدار خالی تکیه نشود. |
| `FILE_UPLOAD_TRANSCODE_VIDEOS` | `boolean` | `true` | در صورت تنظیم روی `false`، فرآیند ترنسکد ویدیو کاملاً غیرفعال شده، ارسال درخواست های ترنسکد (`POST /transcode`) به ورکرهای محلی و ریموت متوقف شده و از اجرای پروسه ورکر محلی جلوگیری میشود. |

## روش های استقرار و راه اندازی

### ۱. استقرار خودکار و یکپارچه (سرور تکی / Docker)

اگر گفتگوی اوج ملک را با استفاده از Docker Compose پیشفرض یا اسکریپت نصب استاندارد اجرا میکنید، نیازی به راه اندازی یا اجرای جداگانه Media Worker ندارید.

- در استقرار Docker، `scripts/docker-entrypoint.sh` فقط وقتی `WEBHOOK_SECRET` از قبل در محیط وجود دارد ورکر را زودتر اجرا می‌کند. اگر secret خالی باشد، راه‌اندازی به تعویق می‌افتد تا Chat ابتدا آن را تولید/بازیابی کند؛ سپس server با `localWorkerManager` ورکر را با محیط احراز هویت‌شده اجرا می‌کند.
- در استقرارهای دستی/Node، ماژول `localWorkerManager` وضعیت پورت ورکر را بررسی کرده و در صورت نیاز پروسه `worker/index.js` را اجرا و مدیریت میکند.

:::tip غیرفعال کردن ترنسکد ویدیو و ورکر محلی
چنانچه به ترنسکد ویدیوها نیازی ندارید یا میخواهید در سرورهای با منابع محدود از مصرف پردازنده (CPU) و حافظه رم جلوگیری کنید، متغیر `FILE_UPLOAD_TRANSCODE_VIDEOS=false` را در `.env` (یا از طریق پنل مدیریت در بخش **تنظیمات > آپلود فایل**) تنظیم نمایید. در این وضعیت:

- فایل های ویدیویی آپلودشده بدون تبدیل مجدد در فرمت اصلی خود نگهداری میشوند.
- سرور گفتگوی اوج ملک ارسال هرگونه درخواست ترنسکد (`POST /transcode`) به ورکرهای محلی یا ریموت را متوقف میکند.
- پروسه ورکر محلی در پس زمینه توسط `scripts/docker-entrypoint.sh` یا مدیر ورکر داخلی (`localWorkerManager`) اجرا نخواهد شد.
:::

### ۲. کانتینر مجزا و Docker Compose

ایمیج مجزای Media Worker را از سورس بررسی‌شدهٔ پروژه بسازید. برچسب زیر محلی است و وجود ایمیج در رجیستری عمومی فرض نمی‌شود:

```bash
docker build -t ouj-chat-worker:local ./worker
```

فایل Dockerfile ورکر شامل Node.js و FFmpeg، کاربر غیر ریشه و healthcheck است. پیش از استقرار، ایمیج ساخته‌شده را بررسی کنید.

#### شروع سریع با دستور `docker run`

```bash
docker run -d \
  --name ouj-chat-media-worker \
  --restart unless-stopped \
  -p 8080:8080 \
  -e WORKER_PORT=8080 \
  -e WORKER_CONCURRENCY=2 \
  -e WEBHOOK_SECRET=your-secure-webhook-secret \
  -e STORAGE_DRIVER=remote \
  -e STORAGE_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com \
  -e STORAGE_BUCKET=my-ouj-chat-bucket \
  -e STORAGE_REGION=auto \
  -e STORAGE_ACCESS_KEY_ID=your-access-key \
  -e STORAGE_SECRET_ACCESS_KEY=your-secret-key \
  -e STORAGE_FORCE_PATH_STYLE=true \
  ouj-chat-worker:local
```

#### اجرا با Docker Compose

برای اجرای Media Worker روی یک سرور مجزا با منابع CPU/RAM بالا:

**۱. ورود به مسیر `worker/`:**

```bash
cd /opt/ouj-chat/worker
```

**۲. ساخت و تنظیم فایل `.env` برای ورکر:**

```txt
WORKER_PORT=8080
WORKER_CONCURRENCY=4
WEBHOOK_SECRET=your-secure-webhook-secret
STORAGE_DRIVER=remote
STORAGE_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
STORAGE_BUCKET=my-ouj-chat-bucket
STORAGE_REGION=auto
STORAGE_ACCESS_KEY_ID=your-access-key
STORAGE_SECRET_ACCESS_KEY=your-secret-key
STORAGE_FORCE_PATH_STYLE=true
```

**۳. اجرا با Docker Compose:**

```bash
docker compose -f docker-compose.yaml up -d
```

پیش از اجرا، `worker/docker-compose.yaml` را برای استفاده از ایمیج تأییدشدهٔ خود یا بخش محلی `build:` تنظیم کنید. نسخهٔ سورس بررسی‌شده باید با برنامه همسان باشد؛ رجیستری عمومی یا برچسب ایمیج به استقرار شما بستگی دارد.

### ۳. استقرار روی پلتفرم های ابری (Render, Railway, Fly.io, Koyeb)

میتوانید ورکر را به صورت یک سرویس کانتینری وب (Web Service) روی پلتفرم های PaaS اجرا کنید.

#### پلتفرم Render

۱. در پنل [Render](https://render.com) یک **Web Service** جدید ایجاد کنید.

۲. مخزن گیت گفتگوی اوج ملک خود را متصل نمایید.

۳. تنظیمات سرویس را به شکل زیر وارد کنید:
   - **Runtime**: `Docker`
   - **Dockerfile Path**: `worker/Dockerfile`
   - **Docker Context**: `.`

۴. متغیرهای محیطی را اضافه کنید:
   - `WORKER_PORT`: `8080`
   - `WORKER_CONCURRENCY`: `2`
   - `WEBHOOK_SECRET`: *(مشابه سرور گفتگوی اوج ملک)*
   - `STORAGE_DRIVER`: `remote`
   - `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`, `STORAGE_FORCE_PATH_STYLE`

۵. در فایل `.env` سرور اصلی گفتگوی اوج ملک مقادیر زیر را قرار دهید:
   ```txt
   WORKER_URL=https://your-media-worker.onrender.com
   WEBHOOK_URL=https://ouj-chat.example.com/api/uploads/webhook/processed
   WEBHOOK_SECRET=your-secure-webhook-secret
   STORAGE_PROCESSING_MODE=remote
   ```

#### پلتفرم های Railway / Fly.io

- **استقرار ابری**: ورکر را کنار برنامه با دسترسی فایل محلی/S3 مشترک و callback معتبر تنظیم کنید. دیتابیس فعال برنامه MongoDB است؛ نمودارهای تاریخی PostgreSQL در IaC قدیمی‌اند و ساخت خودکار MongoDB را ثابت نمی‌کنند. [استقرار ابری](./Cloud-Deployment.md#استقرار-خودکار-با-railway-زیرساخت-به-عنوان-کد-iac) را ببینید.
- **راهاندازی دستی (Railway / Fly.io)**: ساخت مستقیم از `worker/Dockerfile` با دایرکتوری ریشه `worker`. پورت تعریف شده در `WORKER_PORT` (`8080`) را در معرض دسترسی قرار دهید و مطمئن شوید ورکر امکان دسترسی به Endpoint باکت S3 و `WEBHOOK_URL` سرور چت را دارد.

### ۴. استقرار به عنوان سرویس Systemd (سرور VPS لینوکس)

در صورتی که گفتگوی اوج ملک را به صورت مستقیم و بدون داکر روی لینوکس اجرا میکنید:

**۱. نصب پیشنیازهای سیستمی:**

```bash
sudo apt update
sudo apt install -y ffmpeg nodejs
```

**۲. نصب وابستگی های ورکر:**

```bash
cd /opt/ouj-chat/worker
npm ci --omit=dev
```

**۳. ایجاد فایل سرویس در مسیر `/etc/systemd/system/ouj-chat-worker.service`:**

```ini
[Unit]
Description=گفتگوی اوج ملک Media Worker
After=network.target

[Service]
Type=simple
User=ouj-chat
WorkingDirectory=/opt/ouj-chat/worker
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=5
Environment=NODE_ENV=production
EnvironmentFile=/opt/ouj-chat/.env

[Install]
WantedBy=multi-user.target
```

**۴. فعال سازی و اجرای سرویس:**

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now ouj-chat-worker
sudo systemctl status ouj-chat-worker
```

## مستندات API و Endpointها

### ۱. بررسی وضعیت سلامت (Health Check)

**Endpoint:** `GET /health` یا `GET /`

این Endpoint وضعیت سرویس و آمار صف پردازش را برمیگرداند.

```bash
curl http://localhost:8080/health
```

**پاسخ نمونه (`200 OK`):**

```json
{
  "status": "ok",
  "service": "ouj-chat-media-worker",
  "queue": {
    "pending": 0,
    "queued": 0,
    "concurrency": 2
  }
}
```

### ۲. ارسال کار ترنسکد (Transcode Dispatch)

**Endpoint:** `POST /transcode`

فایل رسانه ای را برای پردازش غیرهمگام به ورکر تحویل میدهد.

**هدرها (Headers):**
- `Content-Type: application/json`
- `x-ouj-chat-webhook-secret: <WEBHOOK_SECRET>`

**نمونه بدنه درخواست (Request Body):**

```json
{
  "fileId": "123",
  "storageKey": "uploads/video-abc1234.mp4",
  "storedName": "original-video.mov",
  "mimeType": "video/quicktime",
  "encryptionType": "none",
  "callbackUrl": "https://ouj-chat.example.com/api/uploads/webhook/processed"
}
```

**پاسخ (`202 Accepted`):**

```json
{
  "success": true,
  "message": "Transcode job accepted",
  "fileId": "123",
  "queuePosition": 0
}
```

### ۳. فراخوانی Webhook سرور گفتگوی اوج ملک

**Endpoint روی سرور گفتگوی اوج ملک:** `POST /api/uploads/webhook/processed`

پس از اتمام عملیات، ورکر این درخواست را به سرور گفتگوی اوج ملک ارسال میکند.

**هدرها:**
- `Content-Type: application/json`
- `x-ouj-chat-webhook-secret: <WEBHOOK_SECRET>`

**بدنه درخواست در صورت موفقیت (`status: "ready"`):**

```json
{
  "fileId": "123",
  "status": "ready",
  "transcodedStorageKey": "uploads/video-abc1234-h264-9f2d1e4a.mp4",
  "thumbStorageKey": "uploads/video-abc1234-thumb.jpg",
  "width": 1920,
  "height": 1080,
  "duration": 42.5
}
```

**بدنه درخواست در صورت خطا (`status: "failed"`):**

```json
{
  "fileId": "123",
  "status": "failed"
}
```

### ۴. تحویل کار Mirror کانال ریموت

میرور رسانه Telegram در کانال ریموت از همین ورکر برای کار سنگین رسانه استفاده می‌کند و اعمال محدودیت اندازه، بررسی ویدیو و بارگذاری در باکت را به ورکر می‌سپارد.

- **ارسال کار:** `POST /mirror-media` به secret مشترک worker نیاز دارد. secret جداگانه هر job فقط URL دریافت byte بعدی را محافظت می‌کند.
- **دریافت بایت‌ها:** ورکر بایت‌های رمزگشایی شده منبع را از مسیر محافظت شده با secret یعنی `GET /api/remote-channel/blob/:jobId` روی سرور می‌گیرد.
- **callback نتیجه:** `POST /api/remote-channel/webhook/mirror-done` فایل‌ها را متصل کرده، به‌روزرسانی SSE را منتشر می‌کند و تحویل‌های تکراری را حذف می‌کند.
- **Fallback:** هنگامی که worker ریموت در دسترس نباشد، server می‌تواند از مسیر inline محلی با timeout استفاده کند. رسانه mirror می‌تواند به دیسک محلی fallback کند و ویدیو همچنان وارد pipeline عادی transcode می‌شود. این fallback تضمین durability نیست؛ source/checkpoint حفظ و کار قطع‌شده reconcile شود.

## نکات امنیتی و بهترین شیوه ها

۱. **همگام‌سازی `WEBHOOK_SECRET`**: رشته تصادفی پرآنتروپی یکسان روی Chat و Worker تنظیم شود. secret پیکربندی‌نشده `503` و header نامعتبر `401` می‌دهد. secret فعلی ایستاست؛ rotation آن در deployment هماهنگ شود و credential تاریخ‌دار نیست.

۲. **جداسازی شبکه (Network Isolation)**: در استقرارهای چندسروری، ورکر را روی IP خصوصی شبکه محلی قرار داده یا با فایروال (UFW یا Security Groups) دسترسی به `POST /transcode` را تنها به IP سرور گفتگوی اوج ملک محدود کنید.

۳. **تنظیم همزمانی و تخصیص منابع**:
   - پردازش ویدیو به شدت متکی بر CPU و RAM است.
   - توصیه همزمانی (`WORKER_CONCURRENCY`): اختصاص `1` پردازش همزمان به ازای هر ۱ تا ۲ هسته vCPU اختصاصی.
   - روی سرور ۴ هسته ای، مقدار `WORKER_CONCURRENCY=2` یا `3` انتخاب مناسبی برای جلوگیری از اشباع پردازنده است.

۴. **فضای دیسک موقت (Temp Storage)**: اطمینان حاصل کنید که فضای کافی روی دیسک در مسیر `/tmp` وجود دارد تا فایل های خام و تبدیل شده در حین پردازش بدون مشکل ذخیره شوند.

۵. **سیاست URL و اندازه**: `WORKER_ALLOWED_URL_ORIGINS` حداقلی، HTTPS ترجیحی و سقف byte/queue/timeout متناسب با میزبان مشترک 4-vCPU و حدود 8-GiB تنظیم شود. ورکر URL fetcher عمومی نیست. اعتبارسنجی فعلی مقصد literal خصوصی/metadata را رد می‌کند، اما پاسخ DNS را pin نمی‌کند؛ کنترل DNS rebinding در مرز deployment بازبینی شود.

## عیب یابی (Troubleshooting)

### خطای `401 Unauthorized` از ورکر

- بررسی کنید که مقدار `WEBHOOK_SECRET` در فایل `.env` سرور گفتگوی اوج ملک با مقدار آن در ورکر کاملاً یکسان باشد.
- در صورت وجود کاراکترهای خاص در توکن، آن را داخل دابل کوتیشن (`"..."`) قرار دهید.

### عدم دریافت نتیجه Webhook در سرور گفتگوی اوج ملک

- اطمینان حاصل کنید که `WEBHOOK_URL` در سرور گفتگوی اوج ملک به یک آدرس عمومی و در دسترس ورکر اشاره دارد (مثلاً `https://ouj-chat.example.com/api/uploads/webhook/processed`).
- اگر از آدرس های محلی (`localhost` یا `127.0.0.1`) استفاده میکنید، مطمئن شوید هر دو سرویس روی یک هاست و شبکه اجرا میشوند.
- eventهای ساختاریافتهٔ ورکر مانند `worker.callback.rejected` و فیلدهای محدود `status`/`errorCode` را بررسی کنید.

### خطای FFmpeg در حین پردازش

- اطمینان حاصل کنید که بسته های FFmpeg و FFprobe به درستی نصب شده اند:
  ```bash
  ffmpeg -version
  ffprobe -version
  ```
- لاگ های دقیق خروجی را بررسی کنید:
  ```bash
  journalctl -u ouj-chat-worker -f
  # یا برای Docker
  docker compose -f worker/docker-compose.yaml logs -f
  ```
