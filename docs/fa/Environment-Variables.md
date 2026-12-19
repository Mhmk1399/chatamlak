# متغیرهای محیطی

:::tip

می‌توانید به‌راحتی بیشتر این متغیرها را از طریق پنل مدیریت بدون دست زدن به فایل `.env` پیکربندی کنید. برای اطلاعات بیشتر به [پنل مدیریت](./Admin-Panel.md) مراجعه کنید.

:::

می‌توانید متغیرهای محیطی را برای سفارشی‌سازی رفتار اپلیکیشن پیکربندی کنید.

```bash
cd /opt/ouj-chat
cp .env.example .env
nano .env
```

## مقادیر قابل پیکربندی

بازتاب کانال خارجی به فعال‌سازی صریح نیاز دارد: پیش‌فرض `REMOTE_CHANNEL`، `REMOTE_CHANNEL_UI` و `REMOTE_CHANNEL_MEDIA_STREAM` برابر `false` است؛ گروه‌ها و کانال‌های داخلی اوج ملک در دسترس می‌مانند.

| متغیر | نوع | پیش‌فرض | توضیح |
|---|---|---:|---|
| `OUJ_CHAT_ENV_FILE` | `string` | `.env` | انتخاب‌گر Compose برای `env_file` زمان اجرای برنامه؛ مقدار `.env.production` را در فایل خصوصی production قرار دهید و همان فایل را با `--env-file` معرفی کنید. |
| `SERVER_PORT` | `integer` | `5174` | پورت سرور API. (`PORT` به‌عنوان جایگزین قدیمی پشتیبانی می‌شود.) |
| `CLIENT_PORT` | `integer` | `80` | پورت listen مربوط به Nginx (همان چیزی که کاربران به آن متصل می‌شوند). |
| `BIND_ADDRESS` | `string` | `localhost` | رابط شبکه مورد اتصال. برای VPS / شبکه‌های خصوصی از `localhost` استفاده کنید تا هنگام غیرفعال بودن فایروال، بک‌اند قابل افشا نباشد؛ و برای کانتینرهای Docker از `0.0.0.0` استفاده کنید. |
| `DATA_DIR` | `string` | `<project_root>/data` | مسیر محلی آپلود، پشتیبان و فایل زمان اجرا؛ سرویس MongoDB فایل‌های دیتابیس را جداگانه مدیریت می‌کند. |
| `DB_CLIENT` | `string` | `mongodb` | مقدار `mongodb` را نگه دارید؛ مقدارهای SQL قدیمی از سوی سرور فعال رد می‌شوند. |
| `MONGODB_URI` | `string` | `""` | رشتهٔ اتصال خصوصی و الزامی replica set یا Atlas. در `.env.example` عمداً خالی است و fallback مربوط به SQL وجود ندارد. [MongoDB](./MongoDB.md) را ببینید. |
| `MONGODB_DATABASE` | `string` | `ouj_chat` | دیتابیس فعال برنامه در MongoDB؛ در نمونه‌های مختلف برنامه یکسان باشد. |
| `MONGODB_MAX_POOL_SIZE` | `integer` | `20` | بیشترین اتصال pool کلاینت MongoDB برای هر فرایند برنامه. |
| `MONGODB_CONNECT_TIMEOUT_MS` | `integer` | `10000` | مهلت انتخاب سرور MongoDB بر حسب میلی‌ثانیه. |
| `NODE_EXTRA_CA_CERTS` | `string` | `""` | مسیر گواهی PEM مرجع مورداعتماد اضافی، در صورت نیاز ارائه‌دهندهٔ دیتابیس یا شبکه. |
| `REDIS_HOST` | `string` | `""` | آدرس اختیاری هاست Redis. در صورت تنظیم، گفتگوی اوج ملک از Redis برای صف های پس زمینه BullMQ (پردازش رسانه)، مدیریت نشست ها و pub/sub به جای مکانیزم درون-فرآیندی استفاده میکند. |
| `REDIS_PORT` | `integer` | `6379` | پورت اختیاری Redis. |
| `REDIS_URL` | `string` | `""` | آدرس URL اختیاری اتصال به Redis (مانند `redis://user:pass@host:port`). |
| `APP_ENV` | `string` | `production` | حالت اجرای سرور (`production` توصیه‌شده/پیش‌فرض است). |
| `APP_DEBUG` | `boolean` | `false` | فعال‌کردن لاگ‌های پرجزئیات اشکال‌زدایی سرور در ترمینال/stdout (خطوط `[app-debug]` برای رویدادهای ارسال پیام/آپلود/ترنسکد/متادیتا). |
| `SIGN_UP` | `boolean` | `true` | اجازه ایجاد حساب‌های جدید از طریق وب‌سایت (`/signup`). (`ACCOUNT_CREATION` به‌عنوان جایگزین قدیمی پشتیبانی می‌شود.) |
| `ADMIN_PANEL` | `boolean` | `true` | فعال‌کردن رابط پنل مدیریت. وقتی `false` باشد، پنل مدیریت کاملاً غیرفعال و غیرقابل‌دسترس است. |
| `FILE_UPLOAD` | `boolean` | `true` | فعال/غیرفعال‌کردن همه آپلودها به‌صورت سراسری (فایل‌های چت + آواتارها). |
| `FILE_UPLOAD_MAX_SIZE_MB` | `integer` | `25` | حداکثر اندازه آپلود هر فایل (مگابایت). (`FILE_UPLOAD_MAX_SIZE` به‌عنوان جایگزین قدیمی به بایت پشتیبانی می‌شود.) |
| `FILE_UPLOAD_MAX_TOTAL_SIZE_MB` | `integer` | `75` | سقف اندازه کل آپلود برای هر پیام (مگابایت). (`FILE_UPLOAD_MAX_TOTAL_SIZE` به‌عنوان جایگزین قدیمی به بایت پشتیبانی می‌شود.) |
| `FILE_UPLOAD_MAX_FILES` | `integer` | `10` | حداکثر تعداد فایل‌های آپلودشده در یک پیام. |
| `FILE_UPLOAD_TRANSCODE_VIDEOS` | `boolean` | `true` | تبدیل ویدیوهای آپلودشده به H.264/AAC MP4 و نگه‌داشتن فقط فایل تبدیل‌شده. به `ffmpeg` نیاز دارد. |
| `STORAGE_DRIVER` | `string` | `local` | درایور ذخیره سازی قابل پیکربندی (`local` برای دیسک محلی، `remote` برای ذخیره سازی ابری ریموت). مستندات [ذخیره سازی ابری](./Object-Storage.md) را ببینید. |
| `STORAGE_ENDPOINT` | `string` | `""` | نشانی URL سرویس ذخیره سازی ابری (مانند AWS S3، Cloudflare R2، MinIO، ArvanCloud، Wasabi). |
| `STORAGE_BUCKET` | `string` | `""` | نام باکت (Bucket) ذخیره سازی. |
| `STORAGE_REGION` | `string` | `auto` | منطقه جغرافیایی باکت (مانند `us-east-1`، `eu-central-1`). |
| `STORAGE_ACCESS_KEY_ID` | `string` | `""` | کلید دسترسی Storage Access Key ID. |
| `STORAGE_SECRET_ACCESS_KEY` | `string` | `""` | کلید محرمانه Storage Secret Access Key. |
| `STORAGE_PUBLIC_URL` | `string` | `""` | پیشوند URL اختیاری دامنه CDN (مانند `https://cdn.example.com`). |
| `APP_PUBLIC_URL` | `string` | `""` | آدرس عمومی رابط کاربری (با کاما جدا شود) که مجاز به آپلود مستقیم در باکت است. در صورت خالی بودن تشخیص داده میشود. |
| `STORAGE_AUTO_CORS` | `boolean` | `false` | تنظیم خودکار CORS باکت برای آپلود مرورگر. |
| `STORAGE_EXPIRES_IN` | `integer` | `3600` | زمان انقضا به ثانیه برای Presigned URLها. |
| `STORAGE_FORCE_PATH_STYLE` | `boolean` | `true` | فعال سازی ساختار URL به روش path-style (مقدار `true` برای MinIO، R2، ArvanCloud توصیه میشود). |
| `STORAGE_PROXY_URL` | `string` | `""` | آدرس پروکسی اختیاری برای درخواست های فضای ذخیره سازی ابری. |
| `WORKER_URL` | `string` | `""` | آدرس پایه worker خارجی پردازش رسانه برای ترنسکد با HTTP push (مانند `https://worker.example.com`). |
| `WORKER_PORT` | `integer` | `8080` | پورت سرویس Media Worker مستقل (`worker/`). در صورت خالی بودن `WORKER_URL`، پلتفرم گفتگوی اوج ملک از این مقدار برای ساخت آدرس پیشفرض ورکر محلی (`http://127.0.0.1:8080`) استفاده میکند. |
| `STORAGE_PROCESSING_MODE` | `string` | `auto` | حالت گردش کار پردازش مدیا (`auto`، `local`، `remote`). |
| `STORAGE_PROCESSING_TIMEOUT_MS` | `integer` | `120000` | مهلت زمانی تلاش مجدد به میلی ثانیه برای ارسال کارهای ترنسکد به ورکر ریموت پیش از انتقال به ورکر محلی (در حالت `auto`) یا عدم موفقیت ارسال (در حالت `remote`). |
| `WEBHOOK_SECRET` | `string` | *(تولید خودکار)* | توکن امنیتی هدر `x-ouj-chat-webhook-secret` برای احراز هویت ارتباطات میان گفتگوی اوج ملک و Media Worker. |
| `WEBHOOK_URL` | `string` | `""` | آدرس بازخوانی (Callback) عمومی Webhook سرور گفتگوی اوج ملک ارسالی به workerها (مانند `https://ouj-chat.example.com/api/uploads/webhook/processed`). |
| `STORAGE_ENCRYPTION_MODE` | `string` | `remote` | استراتژی رمزنگاری ذخیره سازی (`remote` برای سمت ارائه دهنده، `local` برای رمزنگاری سمت اپلیکیشن). |
| `MESSAGE_FILE_RETENTION` | `integer` | `7` | حذف خودکار فایل‌های پیام آپلودشده پس از N روز (`0` غیرفعال می‌کند). |
| `MESSAGE_TEXT_RETENTION` | `integer` | `0` | حذف خودکار پیام‌های فقط‌متنی پس از N روز (`0` غیرفعال می‌کند). |
| `MESSAGE_MAX_CHARS` | `integer` | `4000` | حداکثر طول پیام. |
| `REMOTE_CHANNEL` | `boolean` | `false` | فعال‌کردن worker سمت‌سرور کانال ریموت. |
| `REMOTE_CHANNEL_UI` | `boolean` | `false` | نمایش تنظیمات کانال ریموت به مالکان کانال در رابط کاربری. وقتی `false` باشد، این بخش از کاربران عادی پنهان می‌شود (و درخواست‌های API کاربران رد می‌شود) — فقط ادمین‌های سرور می‌توانند میرورینگ را از طریق پنل ادمین پیکربندی کنند. |
| `REMOTE_CHANNEL_MEDIA_STREAM` | `boolean` | `false` | اجازه به مالکان کانال برای فعال‌کردن گزینه «Stream Media Files» در رابط کاربری. وقتی `false` باشد، این گزینه برای همه کانال‌ها غیرفعال و قفل می‌شود. |
| `REMOTE_CHANNEL_TELEGRAM_API_ID` | `integer` | `0` | API ID مربوط به Telegram. |
| `REMOTE_CHANNEL_TELEGRAM_API_HASH` | `string` | `""` | API hash مربوط به Telegram. |
| `REMOTE_CHANNEL_TELEGRAM_SESSION_STRING` | `string` | `""` | StringSession مربوط به Telegram. با آن مانند یک رمز عبور رفتار کنید. |
| `REMOTE_CHANNEL_TELEGRAM_PROXY_URL` | `string` | `""` | نشانی پراکسی MTProto مربوط به Telegram. (`REMOTE_CHANNEL_PROXY_URL` به‌عنوان جایگزین قدیمی پشتیبانی می‌شود.) |
| `REMOTE_CHANNEL_OUJ_CHAT_PROXY_URL` | `string` | `""` | پراکسی HTTP/HTTPS برای درخواست‌های خروجی از این سرور به سرورهای ریموت گفتگوی اوج ملک. |
| `REMOTE_CHANNEL_TICK_MODE` | `boolean` | `false` | وقتی `true` باشد، حلقه‌های poll پس‌زمینه خاموش می‌مانند تا میزبان serverless بتواند sleep شود.  |
| `REMOTE_CHANNEL_CRON_SECRET` | `string` | *(تولید خودکار)* | secret مشترک برای endpoint مربوط به tick. |
| `REMOTE_CHANNEL_POLL_INTERVAL_MS` | `integer` | `5000` | فاصله زمانی بررسی منابع فعال کانال ریموت توسط poller (`1000`-`900000`). |
| `REMOTE_CHANNEL_TELEGRAM_POLL_LIMIT` | `integer` | `50` | حداکثر تعداد پست‌های Telegram دریافت‌شده در هر poll برای هر منبع (`1`-`100`). |
| `REMOTE_CHANNEL_QUEUE_INTERVAL_MS` | `integer` | `1000` | فاصله زمانی پردازش پست‌های ریموت در انتظار توسط worker صف بازتاب. |
| `REMOTE_CHANNEL_QUEUE_MAX_ATTEMPTS` | `integer` | `10` | حداکثر تعداد تلاش مجدد پیش از آنکه یک پست ریموت در صف به‌عنوان ناموفق علامت‌گذاری شود. |
| `REMOTE_CHANNEL_QUEUE_BATCH_SIZE` | `integer` | `10` | حداکثر تعداد پست‌های ریموت در صف که در هر تیک worker پردازش می‌شوند (`1`-`50`). |
| `REMOTE_CHANNEL_QUEUE_CONCURRENCY` | `integer` | `3` | تعداد آیتم‌های در صف که به‌صورت هم‌زمان در هر تیک worker پردازش می‌شوند. همچنین تعداد منابعی که به‌صورت موازی poll می‌شوند را کنترل می‌کند. |
| `REMOTE_CHANNEL_QUEUE_STALE_LOCK_MS` | `integer` | `300000` | سنی که پس از آن یک قفل صف درحال‌پردازش کهنه تلقی شده و می‌تواند دوباره تلاش شود. |
| `CHAT_PENDING_TEXT_TIMEOUT` | `integer` | `300000` | علامت‌گذاری پیام متنی در انتظار به‌عنوان ناموفق پس از این مهلت (میلی‌ثانیه). |
| `CHAT_PENDING_FILE_TIMEOUT` | `integer` | `1200000` | علامت‌گذاری پیام فایل در انتظار به‌عنوان ناموفق / مهلت XHR برای آپلودها (میلی‌ثانیه). |
| `CHAT_PENDING_RETRY_INTERVAL` | `integer` | `4000` | آهنگ تلاش مجدد برای ارسال‌های در انتظار هنگام اتصال (میلی‌ثانیه). |
| `CHAT_PENDING_STATUS_CHECK_INTERVAL` | `integer` | `1000` | فاصله زمانی بررسی مهلت پیام‌های در انتظار (میلی‌ثانیه). |
| `CHAT_CACHE_TTL` | `integer` | `24` | زمان زنده‌بودن کش محلی برای فهرست چت‌ها و کش پیام‌ها (ساعت). |
| `CHAT_MESSAGE_FETCH_LIMIT` | `integer` | `60` | حداکثر تعداد پیام‌های درخواستی در هر دریافت چت (پنجره اولیه/جدیدترین). |
| `CHAT_MESSAGE_PAGE_SIZE` | `integer` | `60` | اندازه صفحه برای بارگذاری پیام‌های قدیمی‌تر هنگام اسکرول به بالا. |
| `CHAT_LIST_REFRESH_INTERVAL` | `integer` | `20000` | فاصله زمانی تازه‌سازی پس‌زمینه فهرست چت‌ها (میلی‌ثانیه). |
| `CHAT_HEALTH_CHECK_INTERVAL` | `integer` | `10000` | فاصله زمانی بررسی سلامت اتصال (میلی‌ثانیه). |
| `CHAT_SSE_RECONNECT_DELAY` | `integer` | `2000` | تأخیر پیش از اتصال مجدد SSE پس از خطا (میلی‌ثانیه). |
| `WS_HEARTBEAT_INTERVAL_MS` | `integer` | `30000` | فرکانس ارسال فریم‌های پینگ heartbeat وب‌سوکت به کلاینت‌ها (میلی‌ثانیه). |
| `WS_HEARTBEAT_TIMEOUT_MS` | `integer` | `10000` | مهلت زمانی پیش از قطع اتصال کلاینت‌های غیرپاسخگو وب‌سوکت (میلی‌ثانیه). |
| `CHAT_SEARCH_MAX_RESULTS` | `integer` | `5` | حداکثر تعداد کاربران نمایش‌داده‌شده در نتایج جستجو. |
| `CHAT_VOICE_WAVEFORM_MAX_DECODE_MB` | `integer` | `5` | حداکثر اندازه فایل صوتی (مگابایت) مجاز برای رمزگشایی شکل‌موج سمت‌کلاینت. (`CHAT_VOICE_WAVEFORM_MAX_DECODE_BYTES` به‌عنوان جایگزین قدیمی به بایت پشتیبانی می‌شود.) |
| `CHAT_VOICE_WAVEFORM_MAX_DECODE_SECONDS` | `integer` | `480` | حداکثر مدت‌زمان صوت (ثانیه) مجاز برای رمزگشایی شکل‌موج سمت‌کلاینت. |
| `NICKNAME_MAX_CHARS` | `integer` | `24` | حداکثر طول نام مستعار برای کاربران و گروه‌ها. (`NICKNAME_MAX` به‌عنوان جایگزین قدیمی پشتیبانی می‌شود.) |
| `USERNAME_MAX_CHARS` | `integer` | `16` | حداکثر طول نام کاربری برای کاربران و گروه‌ها. (`USERNAME_MAX` به‌عنوان جایگزین قدیمی پشتیبانی می‌شود.) |
| `STORAGE_ENCRYPTION_KEY` | `string` | *(تولید خودکار)* | کلید پایدار رمزنگاری در حالت سکون. پس از ذخیره در پایگاه‌داده، مقدار متفاوت در محیط باعث خطای مهلک در راه‌اندازی می‌شود. چرخش کلید فقط با رمزنگاری مجدد داده‌های قدیمی انجام شود. |
| `ADMIN_API_TOKEN` | `string` | *(تولید خودکار)* | توکن احراز هویت برای نقاط پایانی API مدیریت محلی. |
| `VAPID_PUBLIC_KEY` | `string` | *(تولید خودکار)* | کلید عمومی Web Push (برای Push notifications موردنیاز است). مقدار متفاوت در محیط پس از اولین اجرا باعث خطای مهلک در راه‌اندازی می‌شود. |
| `VAPID_PRIVATE_KEY` | `string` | *(تولید خودکار)* | کلید خصوصی Web Push (برای Push notifications موردنیاز است). مقدار متفاوت در محیط پس از اولین اجرا باعث خطای مهلک در راه اندازی می‌شود. |
| `VAPID_SUBJECT` | `string` | *(تولید خودکار)* | مخاطب برای VAPID (ایمیل یا URL). توسط ارائه‌دهندگان push استفاده می‌شود. |
| `PUSH_PROXY_URL` | `string` | `""` | نشانی پراکسی برای تحویل Push notification. زمانی استفاده کنید که سرور شما نمی‌تواند مستقیماً به نقاط پایانی سرویس‌های push دسترسی پیدا کند. |
| `CALL` | `boolean` | `true` | فعال یا غیرفعال کردن کل قابلیت تماس‌. در حالت خاموش، API شروع تماس‌ها را رد می‌کند و دکمه‌های تماس غیرفعال نمایش داده می‌شوند. |
| `CALL_VIDEO` | `boolean` | `true` | فعال یا غیرفعال کردن فقط تماس‌های تصویری. |
| `CALL_MAX_DURATION` | `integer` | `0` | پایان دادن خودکار به تماس‌های برقرار شده پس از این تعداد دقیقه (۱ تا ۱۴۴۰). مقدار `0` یعنی بدون محدودیت. |
| `TURN_STUN_URL` | `string` | `stun:stun.l.google.com:19302` | آدرس سرور STUN جهت برقراری اتصال نظیربه‌نظیر WebRTC برای تماس‌های صوتی و تصویری. |
| `TURN_URL` | `string` | `""` | آدرس سرور TURN برای رله ترافیک در شبکه‌های دارای فایروال محدود یا NAT متقارن. |
| `TURN_USERNAME` | `string` | `""` | نام کاربری احراز هویت سرور TURN. |
| `TURN_CREDENTIAL` | `string` | `""` | گذرواژه احراز هویت سرور TURN. |
| `TURN_TOKEN_ID` | `string` | `""` | شناسه کلید TURN در Cloudflare Calls. در صورت تنظیم، فهرست سرورهای ICE در هر جلسه از طریق کلاودفلر صادر می‌شود. |
| `TURN_API_TOKEN` | `string` | `""` | توکن API برای صدور اعتبارنامه‌های موقت TURN (با اعتبار ۲۴ ساعت) از طریق Cloudflare Calls. |

:::info

**Push notifications به HTTPS نیاز دارند** (به‌جز `localhost` برای توسعه). iOS به یک PWA نصب‌شده نیاز دارد (iOS 16.4+).

:::

:::info

**رمزنگاری در حالت سکون:** مقدار `STORAGE_ENCRYPTION_KEY` را با دیتابیس سازگار نگه دارید. `ensureSystemSecrets` کلیدها را از محیط اجرا یا دیتابیس می‌گیرد، کلید گم‌شده را تولید می‌کند و برای ذخیره در `.env` پروژه تلاش می‌کند. این رفتار تضمین رمزنگاری سمت برنامه برای همهٔ آپلودهای مستقیم S3 نیست. پروفایل production زیر از رمزنگاری سمت provider استفاده می‌کند که باید برای باکت خصوصی Chat فعال و صحت آن بررسی شود.

:::

## محیط production در Compose {#production-compose-environment}

فایل ریشهٔ `.env.production.example` نقطهٔ شروعِ بدون اطلاعات محرمانه است. فایل خصوصی `.env.production` در کنترل نسخه نادیده گرفته و از ورودی ساخت Docker کنار گذاشته می‌شود؛ بنابراین باید خصوصی به میزبان استقرار منتقل یا همان‌جا آماده شود. فایل خصوصی موجود را بازنویسی نکنید. برای ساخت فایل جدید روی میزبان Ubuntu:

```sh
cp -n .env.production.example .env.production
chmod 600 .env.production
```

فایل را خصوصی ویرایش کنید و `OUJ_CHAT_ENV_FILE=.env.production` را نگه دارید. در همهٔ فرمان‌های Compose مربوط به production، `--env-file .env.production` را وارد کنید. این گزینه مقدارهای [جای‌گذاری متغیر Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation) را می‌دهد؛ انتخاب‌گر `env_file` مخزن با مقدار `${OUJ_CHAT_ENV_FILE:-.env}`، محیط کامل فایل انتخاب‌شده را هم به کانتینر برنامه می‌رساند. خود گزینه به‌تنهایی جای [تنظیم محیط کانتینر](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/) را نمی‌گیرد. بدون تغییر انتخاب‌گر، پیش‌فرض همان `.env` می‌ماند.

| بخش | پروفایل production |
|---|---|
| اجرای برنامه | `APP_ENV=production`؛ مقدار `NODE_ENV=production` در Compose و مرحلهٔ نهایی Dockerfile تنظیم می‌شود، نه در فایل‌های نمونهٔ env. |
| پورت و فایل | `SERVER_PORT=5174`، `CLIENT_PORT=443`، `BIND_ADDRESS=0.0.0.0`، `DATA_DIR=/app/data`. volume دادهٔ اجرا را ماندگار نگه دارید. |
| دیتابیس | `DB_CLIENT=mongodb`، `MONGODB_DATABASE=ouj_chat`، `MONGODB_MAX_POOL_SIZE=20`؛ مقدار عمداً خالی `MONGODB_URI` را خصوصی تکمیل کنید. |
| ذخیره‌سازی | `STORAGE_DRIVER=remote`، `STORAGE_ENCRYPTION_MODE=remote`، `STORAGE_AUTO_CORS=false`؛ endpoint، باکت، region و اطلاعات دسترسی provider خود را وارد کنید. |
| ورکر فرزند محلی | `START_LOCAL_WORKER=auto`، `WORKER_CONCURRENCY=1`، `WORKER_URL=http://127.0.0.1:8080`، `WEBHOOK_URL=http://127.0.0.1:5174/api/uploads/webhook/processed`. این نشانی‌های loopback مربوط به کانتینر یکپارچه‌اند. |
| تماس | `CALL=true`؛ مقدارهای اختیاری TURN تا تنظیم رلهٔ خودتان خالی می‌مانند. |
| سرویس‌های اختیاری | هر سه گزینهٔ `REMOTE_CHANNEL`، `REMOTE_CHANNEL_UI` و `REMOTE_CHANNEL_MEDIA_STREAM` برابر `false` هستند؛ مقدارهای اتصال Redis خالی می‌مانند. |

پیش از اجرا، `APP_PUBLIC_URL` را با مبدأ دقیق HTTPS برنامه، مانند `https://chat.example.com`، و مقدارهای `STORAGE_ENDPOINT`، `STORAGE_BUCKET`، `STORAGE_REGION`، `STORAGE_ACCESS_KEY_ID` و `STORAGE_SECRET_ACCESS_KEY` را تکمیل کنید. باکت خصوصی Chat داشته باشید و رمزنگاری سمت provider آن را بررسی کنید. CORS خودکار را خاموش نگه دارید و CORS باکت را دستی برای همان مبدأ دقیق برنامه تنظیم کنید؛ [ذخیره‌سازی ابری](./Object-Storage.md) را ببینید.

اگر از دیتابیس موجود استفاده می‌کنید، کلیدهای متناظر رمزنگاری، VAPID و سایر کلیدهای پایدار سیستم را خصوصی منتقل کنید و با مقدارهای تازهٔ فایل نمونه جایگزین نکنید. برای راه‌اندازی اولیهٔ کانتینر یکپارچه، `WEBHOOK_SECRET` و `STORAGE_ENCRYPTION_KEY` باید پیش از اجرای برنامه یا ورکر، به‌صورت سازگار تکمیل شوند. تولید کلید هنگام اجرا، فایل `.env.production` میزبان یا ورکری را که قبلاً شروع شده به‌روز نمی‌کند. دیتابیس جدید می‌تواند کلیدهای تازهٔ آماده‌شده داشته باشد؛ آن‌ها را برای اجراهای بعدی و بازیابی امن نگه دارید.

فایل‌های معتبر `certs/cert.pem` و `certs/key.pem` را آماده، دامنه و `server_name` در Nginx را تنظیم و دسترسی replica set امن MongoDB را از شبکهٔ برنامه با کاربر کم‌اختیار Chat بررسی کنید. در VPS مشترک ممکن است پورت‌های **۸۰ و ۴۴۳** از قبل در اختیار Nginx موجود باشند؛ گفتگوی اوج ملک را با شبکهٔ خصوصی Compose و پراکسی فعلی یکپارچه کنید. از موتور امن MongoDB موجود استفاده کنید و نمونهٔ دوم Nginx یا MongoDB را بدون بررسی اجرا نکنید.

پیکربندی تکمیل‌شده را بدون چاپ مقدارهای محرمانهٔ نهایی بررسی کنید:

```sh
docker compose --env-file .env.production config --quiet
```

فقط روی میزبانی با مقدارهای لازم، گواهی معتبر، تنظیم دامنه و پراکسی، replica set در دسترس و پورت‌های آزاد، کل مجموعه را اجرا کنید:

```sh
docker compose --env-file .env.production up -d --build
```

روی میزبان مشترک، پس از آماده‌کردن اتصال به شبکهٔ خصوصی و پراکسی فعلی، فقط سرویس برنامه را اجرا کنید تا پراکسی دیگری ساخته نشود:

```sh
docker compose --env-file .env.production up -d --build ouj-chat
```

بررسی پیکربندی، آزمون زندهٔ دیتابیس، باکت یا کانتینر نیست. این تنظیمات مهاجرت احراز هویت یا دیتابیس، اتصال هویت Web یا تبدیل پیش‌نمایش‌های فرانت‌اند کسب‌وکار به آگهی و گزارش زنده را انجام نمی‌دهند.

## اعمال تغییرات {#apply-changes}

:::tip

می‌توانید به‌راحتی فایل ‎.env‎ خود را از طریق [اسکریپت نصب](./Deployment-Script.md) ویرایش کنید و این کار به‌طور خودکار تغییرات را اعمال کرده و اپلیکیشن را برای شما بازسازی می‌کند!

:::

**۱. نصب با Docker:**

نمونه‌های زیر از `.env` پیش‌فرض استفاده می‌کنند. برای پروفایل production، گزینهٔ `--env-file .env.production` را هم وارد و انتخاب‌گر `OUJ_CHAT_ENV_FILE` آن را حفظ کنید.

```bash
cd /opt/ouj-chat
# Apply updated runtime env vars from .env
docker compose -f docker-compose.yaml up -d --force-recreate ouj-chat
```

اگر تغییر شما روی مقادیر کلاینت در زمان بیلد تأثیر می‌گذارد، تصویر (image) را نیز دوباره بسازید:

```bash
cd /opt/ouj-chat
docker compose -f docker-compose.yaml up -d --build --force-recreate ouj-chat
```

**۲. نصب دستی (systemd):**

بازسازی کلاینت:

```bash
cd /opt/ouj-chat/client
npm run build
```

راه‌اندازی مجدد سرویس systemd:

```bash
sudo systemctl restart ouj-chat
```

**۳. بارگذاری مجدد Nginx:**

```bash
sudo systemctl reload nginx
```

## متغیرهای آزمون و ورود دیتابیس

`MONGODB_TEST_URI` یک دیتابیس اختصاصی integration با نام دارای `test` یا `e2e` را انتخاب می‌کند. بدون آن، `test:mongo` یک replica set موقت و واقعی می‌سازد. `MONGOMS_SYSTEM_BINARY` می‌تواند فایل اجرایی محلی و سازگار MongoDB را برای آزمون انتخاب کند. `LEGACY_POSTGRES_URI` ورودی خصوصی و فقط مربوط به `db:import-sql -- --postgres` است. مقدار `DB_CLIENT=mongodb` یا پیش‌فرض فعلی را نگه دارید؛ مقدارهای انتخاب‌گر SQL رد می‌شوند. `POSTGRES_*` و `DATABASE_URL` قدیمی، اتصال فعال MongoDB را تنظیم نمی‌کنند. راه‌اندازی و بازیابی کامل در [MongoDB](./MongoDB.md) آمده است.
