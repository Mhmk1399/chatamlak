# Media Worker

Ouj Melk Chat includes a dedicated, lightweight HTTP push **Media Worker** microservice (`worker/`) designed to offload CPU-intensive video transcoding, faststart optimization, thumbnail generation, and metadata extraction from the primary chat server. It has no database, but its accepted-job queue is process memory and is therefore not durable across a worker restart.

Whether deployed as a built-in background process or as a standalone cloud microservice across separate machines or container instances, the Media Worker ensures fast, reliable media processing without degrading real-time chat responsiveness.

## Overview & Key Capabilities

- **Stateless & Database-Agnostic**: The Media Worker does not connect directly to MongoDB. All communication with Ouj Melk Chat occurs over HTTP REST endpoints (`POST /transcode`) and webhook callbacks (`POST /api/uploads/webhook/processed`). MongoDB metadata updates are handled by the main application after its callback.
- **Dual Storage Engine Support**: Native support for both local filesystem storage (`STORAGE_DRIVER=local`) and S3-compatible remote object storage (`STORAGE_DRIVER=remote` — Cloudflare R2, AWS S3, MinIO, ArvanCloud, Wasabi, etc.).
- **Intelligent Transcoding**:
  - Automatically probes video format, codecs, dimensions, and duration using `ffprobe`.
  - Converts incompatible or high-bitrate video formats (MKV, AVI, WebM, HEVC, ProRes, etc.) into universally supported web-compatible H.264 video with AAC audio (`.mp4`).
  - **Smart Faststart Optimization**: If the uploaded video is already web-ready (H.264/AAC with `yuv420p` in an MP4 container), CPU-heavy re-encoding is skipped, applying faststart stream copy (`-movflags +faststart`) so playback starts instantly in client browsers without buffering.
- **Thumbnail Extraction**: Automatically extracts high-quality JPEG thumbnails (`<storageKey>-thumb.jpg`) from the first seconds of video for fast message previews and placeholders.
- **Metadata Extraction**: Measures video dimensions (width and height) and duration in seconds, reporting them to the Ouj Melk Chat backend for instant client layout rendering.
- **Orphan File Cleanup**: Upon successful transcoding, the worker automatically deletes the original raw video from remote storage to prevent duplicate storage consumption.
- **Application Envelope Encryption**: When Ouj Melk Chat's encryption-at-rest (`STORAGE_ENCRYPTION_MODE=local`) is enabled, the worker decrypts files in memory using `STORAGE_ENCRYPTION_KEY`, processes the video, and re-encrypts the output before saving.
- **Retried Webhook Callbacks**: Uses exponential backoff retries (up to 5 attempts) to notify the Ouj Melk Chat server after processing. These retries tolerate brief network interruptions, but are not a durable outbox and do not survive a worker restart.

## Architecture & Workflow

```
┌──────────────┐     1. Upload (Presigned / Multipart)    ┌──────────────────────┐
│  Web / App   │ ───────────────────────────────────────> │ S3 / R2 / Local Disk │
│    Client    │                                          └──────────────────────┘
└──────┬───────┘                                                     ▲
       │                                                             │
       │ 2. Notify Server                                            │ 4. Read raw /
       ▼                                                             │    Upload processed /
┌──────────────┐          3. POST /transcode              ┌──────────┴──────────┐
│   Ouj Melk Chat   │ ───────────────────────────────────────> │ Ouj Melk Chat Media Worker│
│   Backend    │ <─────────────────────────────────────── │    (HTTP Push)       │
└──────────────┘        5. POST /api/uploads/webhook/     └─────────────────────┘
                                processed (with retries)
```

### Execution Steps

1. **Media Upload**: The client uploads media either directly to the local server or via a presigned URL to S3-compatible object storage.
2. **Dispatch**: Ouj Melk Chat dispatches a `POST /transcode` request to the Media Worker containing the file identifier, storage key, encryption settings, and optional callback URLs.
3. **Queueing**: The worker returns `202 Accepted` only after its bounded asynchronous queue accepts the job. A full queue returns `503` with `Retry-After`; concurrency and waiting depth are independently bounded. Acceptance is not durable persistence: a process restart loses queued/in-flight work, so the server must retain enough state for reconciliation or retry.
4. **Processing**: The worker retrieves the raw media, decrypts it in memory if envelope encryption is active, inspects codecs, performs transcoding/faststart copy with FFmpeg, and creates a JPEG thumbnail.
5. **Callback Notification**: The worker posts the completed status, dimensions, duration, and processed storage keys back to Ouj Melk Chat via `POST /api/uploads/webhook/processed` (authenticated via `x-ouj-chat-webhook-secret`).
6. **Real-time Broadcast**: Ouj Melk Chat updates the database record to `ready` and broadcasts an SSE/WebSocket update to all participants in the chat.

## Media Processing Modes (`STORAGE_PROCESSING_MODE`)

Ouj Melk Chat controls media processing dispatch using the `STORAGE_PROCESSING_MODE` environment variable:

| Mode | Description |
|---|---|
| `auto` (Default) | **Remote-First with Local Fallback.** Ouj Melk Chat attempts to dispatch transcoding tasks to the external worker (`WORKER_URL`), retrying failed requests until `STORAGE_PROCESSING_TIMEOUT_MS` expires. In Docker and standard environments, Ouj Melk Chat also automatically spawns and manages the local worker (`http://127.0.0.1:WORKER_PORT`) as a child process. If remote dispatch is unconfigured or times out, the local worker processes the file. |
| `local` | **Direct Local Worker Processing.** Forces all transcoding tasks to be handled directly by the local worker on `http://127.0.0.1:WORKER_PORT`. Remote workers are never contacted. Auto-spawns the local worker child process on startup. |
| `remote` | **Pure Remote Worker Processing.** Dispatches solely to the remote worker (`WORKER_URL`), retrying failed requests until `STORAGE_PROCESSING_TIMEOUT_MS` expires without falling back to local processing. No local worker processes are spawned or monitored on the Ouj Melk Chat server. Ideal for resource-constrained or serverless cloud instances. |

## Environment Variables Reference

### Media Worker Configuration

Configure these variables in the worker's environment (`.env` in `worker/` or container environment):

| Variable | Type | Default | Description |
|---|---|---:|---|
| `WORKER_PORT` | `integer` | `8080` | HTTP port the Media Worker listens on. |
| `WORKER_CONCURRENCY` | `integer` | `2` | Maximum number of concurrent FFmpeg transcode jobs. |
| `WORKER_MAX_QUEUE_DEPTH` | `integer` | `32` | Maximum waiting jobs (bounded in code to 1–256). Full queues return `503`. |
| `WORKER_MAX_INPUT_BYTES` | `integer` | `78643200` | Maximum downloaded/processed input bytes; streamed downloads are stopped at the limit. |
| `WORKER_FETCH_TIMEOUT_MS` | `integer` | `300000` | Per-request timeout for worker HTTP fetches (bounded to 5 seconds–10 minutes). |
| `WORKER_ALLOWED_URL_ORIGINS` | CSV origins | `""` | Explicit origins allowed when caller-selected URLs need private/HTTP access. Metadata endpoints, non-loopback reserved/private literal IPs, unsafe schemes and URL credentials are rejected by default; loopback remains allowed for the local worker flow. |
| `WEBHOOK_SECRET` | `string` | `""` | Shared secret for incoming dispatch and outgoing callbacks (`x-ouj-chat-webhook-secret`). It must match Ouj Melk Chat. A standalone worker with an empty secret fails closed with `503`; never expose it publicly. |
| `STORAGE_DRIVER` | `string` | `local` | Storage driver (`local` for local disk or `remote` / `s3` for object storage). |
| `DATA_DIR` | `string` | `/opt/ouj-chat/data` | Path to Ouj Melk Chat data directory (used when `STORAGE_DRIVER=local`). |
| `STORAGE_BUCKET` | `string` | `""` | S3 / R2 bucket name. |
| `STORAGE_ENDPOINT` | `string` | `""` | S3 / R2 endpoint URL (e.g., `https://<account-id>.r2.cloudflarestorage.com`). |
| `STORAGE_REGION` | `string` | `auto` | S3 / R2 region (e.g., `us-east-1` or `auto`). |
| `STORAGE_ACCESS_KEY_ID` | `string` | `""` | S3 / R2 Access Key ID. |
| `STORAGE_SECRET_ACCESS_KEY` | `string` | `""` | S3 / R2 Secret Access Key. |
| `STORAGE_FORCE_PATH_STYLE` | `boolean` | `true` | Enables path-style URL syntax (`endpoint/bucket/key`). Recommended for Cloudflare R2, MinIO, ArvanCloud, Wasabi. |
| `STORAGE_ENCRYPTION_KEY` | `string` | `""` | *(Optional)* Symmetric encryption key matching Ouj Melk Chat if envelope encryption (`STORAGE_ENCRYPTION_MODE=local`) is enabled. |

### Ouj Melk Chat Server Configuration

Configure these variables in the Ouj Melk Chat backend `.env`:

| Variable | Type | Default | Description |
|---|---|---:|---|
| `WORKER_URL` | `string` | `""` | Base URL of the remote Media Worker (e.g., `https://media-worker.example.com`). Fallback: `MEDIA_WORKER_URL`. |
| `WORKER_PORT` | `integer` | `8080` | Port for the local Media Worker service. Ouj Melk Chat uses this to construct `http://127.0.0.1:WORKER_PORT`. |
| `STORAGE_PROCESSING_MODE` | `string` | `auto` | Media processing strategy (`auto`, `local`, or `remote`). |
| `STORAGE_PROCESSING_TIMEOUT_MS` | `integer` | `120000` | Total retry timeout in milliseconds when dispatching transcode jobs to the remote worker before falling back to local processing in `auto` mode or failing the dispatch in `remote` mode. |
| `WEBHOOK_URL` | `string` | `""` | Public Ouj Melk Chat webhook callback URL sent to external workers (e.g., `https://ouj-chat.example.com/api/uploads/webhook/processed`). Fallback: `WEBHOOK_CALLBACK_URL`. |
| `WEBHOOK_SECRET` | `string` | Deployment-managed | Shared secret for worker dispatch/callbacks. Ensure the same high-entropy value reaches server and worker; do not rely on an empty value. |
| `FILE_UPLOAD_TRANSCODE_VIDEOS` | `boolean` | `true` | When set to `false`, completely disables video transcoding, skips sending any transcode dispatch calls (`POST /transcode`) to either remote or local Media Workers, and prevents spawning or probing the local Media Worker process. |

## Deployment Options

### 1. Built-in Automatic Management (Single Server / Docker)

If you run Ouj Melk Chat via standard Docker Compose or systemd, you do not need to configure or launch the Media Worker separately.

- In Docker deployments, `scripts/docker-entrypoint.sh` starts the worker early only when `WEBHOOK_SECRET` is already present. If the secret is absent, it defers startup so Chat can generate/load the secret first; the server then starts the worker through `localWorkerManager` with the authenticated environment.
- In manual/Node deployments, Ouj Melk Chat's `localWorkerManager` automatically detects whether the worker is listening on `WORKER_PORT` and starts `worker/index.js` as a managed child process if needed.

:::tip Disabling Video Transcoding & Local Worker
To disable video transcoding or save CPU and memory resources on low-spec servers without running worker processes, set `FILE_UPLOAD_TRANSCODE_VIDEOS=false` in your `.env` (or configure it in the Admin Panel under **Settings > File Upload**). When disabled:

- Video files are preserved in their original uploaded format without re-encoding.
- Ouj Melk Chat skips all HTTP transcode dispatch requests (`POST /transcode`) to both local and remote workers.
- The local background worker process is neither spawned by `scripts/docker-entrypoint.sh` nor managed/probed by `localWorkerManager`.
:::

### 2. Standalone Docker Container & Docker Compose

Build a standalone Media Worker image from the reviewed source checkout. The tag below is local; no public registry image is assumed:

```bash
docker build -t ouj-chat-worker:local ./worker
```

The worker Dockerfile includes Node.js and FFmpeg, a non-root user, and a healthcheck. Verify the built image before deployment.

#### Quickstart with `docker run`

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

#### Running with Docker Compose

To run the Media Worker on a dedicated server optimized for media processing (e.g., CPU/GPU-heavy instances):

**1. Create or navigate to `worker/`:**

```bash
cd /opt/ouj-chat/worker
```

**2. Configure the worker `.env`:**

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

**3. Start with Docker Compose:**

```bash
docker compose -f docker-compose.yaml up -d
```

Configure `worker/docker-compose.yaml` to use your verified image or its local `build:` section before starting it. Use the same reviewed source version as the application; a public registry or image tag is deployment-specific.

### 3. Deploying on Cloud Platforms (Render, Railway, Fly.io, Koyeb)

You can deploy the Media Worker as a standalone Web Service on any cloud container platform.

#### Render

1. Create a new **Web Service** on [Render](https://render.com).
2. Connect your Ouj Melk Chat repository.
3. Configure the service settings:
   - **Runtime**: `Docker`
   - **Dockerfile Path**: `worker/Dockerfile`
   - **Docker Context**: `.`
4. Add Environment Variables:
   - `WORKER_PORT`: `8080`
   - `WORKER_CONCURRENCY`: `2`
   - `WEBHOOK_SECRET`: *(Same as Ouj Melk Chat server)*
   - `STORAGE_DRIVER`: `remote`
   - `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`, `STORAGE_FORCE_PATH_STYLE`
5. On your Ouj Melk Chat server `.env`, configure:
   ```txt
   WORKER_URL=https://your-media-worker.onrender.com
   WEBHOOK_URL=https://ouj-chat.example.com/api/uploads/webhook/processed
   WEBHOOK_SECRET=your-secure-webhook-secret
   STORAGE_PROCESSING_MODE=remote
   ```

#### Railway / Fly.io

- **Cloud deployment**: Configure the worker alongside the application with shared local/S3 file access and valid callbacks. The active application database is MongoDB; historical PostgreSQL IaC diagrams are legacy and do not prove automatic MongoDB provisioning. See [Cloud Deployment](./Cloud-Deployment.md#railway-infrastructure-as-code).
- **Manual Setup (Railway / Fly.io)**: Build from `worker/Dockerfile` with root directory context `worker`. Expose the HTTP port defined in `WORKER_PORT` (`8080`). Ensure the worker service has outbound Internet access to reach your object storage endpoint and Ouj Melk Chat `WEBHOOK_URL`.

### 4. Manual Systemd Service (Linux VPS)

If you run Ouj Melk Chat natively with systemd and prefer to run the worker as a separate system service:

**1. Install system prerequisites:**

```bash
sudo apt update
sudo apt install -y ffmpeg nodejs
```

**2. Install worker dependencies:**

```bash
cd /opt/ouj-chat/worker
npm ci --omit=dev
```

**3. Create systemd unit file `/etc/systemd/system/ouj-chat-worker.service`:**

```ini
[Unit]
Description=Ouj Melk Chat Media Worker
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

**4. Start and enable service:**

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now ouj-chat-worker
sudo systemctl status ouj-chat-worker
```

## API Reference & Endpoints

### 1. Health Check

**Endpoint:** `GET /health` or `GET /`

Returns worker health, service identification, and current task queue metrics.

```bash
curl http://localhost:8080/health
```

**Response (`200 OK`):**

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

### 2. Transcode Dispatch

**Endpoint:** `POST /transcode`

Dispatches a media file for asynchronous processing.

**Headers:**
- `Content-Type: application/json`
- `x-ouj-chat-webhook-secret: <WEBHOOK_SECRET>`

**Request Body Schema:**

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

**Response (`202 Accepted`):**

```json
{
  "success": true,
  "message": "Transcode job accepted",
  "fileId": "123",
  "queuePosition": 0
}
```

### 3. Webhook Callback

**Endpoint on Ouj Melk Chat Server:** `POST /api/uploads/webhook/processed`

Sent by the worker to Ouj Melk Chat upon completion.

**Headers:**

- `Content-Type: application/json`
- `x-ouj-chat-webhook-secret: <WEBHOOK_SECRET>`

**Payload on Success (`status: "ready"`):**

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

**Payload on Failure (`status: "failed"`):**

```json
{
  "fileId": "123",
  "status": "failed"
}
```

### 4. Remote Channel Mirror Handoff

Remote Channel Telegram mirroring reuses this worker for heavy media work and offloads size enforcement, video probing, and bucket upload to the worker.

- **Dispatch:** `POST /mirror-media` requires the configured shared worker secret. The separate per-job secret protects only the subsequent byte-pull URL.
- **Byte pull:** the worker fetches the decrypted source bytes from the server via the secret-gated `GET /api/remote-channel/blob/:jobId`.
- **Result callback:** `POST /api/remote-channel/webhook/mirror-done` attaches the files, emits SSE updates, and dedupes repeat deliveries.
- **Fallback:** when a remote worker is not available, the server can use the local inline path with a timeout. Mirrored media can fall back to local disk and mirrored videos still enter the normal transcode pipeline. This fallback is not a durability guarantee; retain source/checkpoint state and reconcile interrupted jobs.

## Security & Best Practices

1. **Synchronize `WEBHOOK_SECRET`**: Always set an identical, high-entropy `WEBHOOK_SECRET` string on both the Ouj Melk Chat server and Media Worker. A missing configured secret fails closed with `503`; a missing/mismatched request header returns `401`. The current secret is static, so rotate it through a coordinated deployment; it is not an expiring credential.
2. **Private Network Isolation**: When deploying across dedicated cloud instances or internal VPCs, bind the Media Worker to internal private IPs or protect it behind a firewall (e.g. UFW or security groups) so that only Ouj Melk Chat server nodes can access `POST /transcode`.
3. **Concurrency & Resource Allocation**:
   - Transcoding is CPU and RAM intensive.
   - Recommended `WORKER_CONCURRENCY`: Set to `1` transcode job per 1–2 dedicated vCPUs.
   - For a 4-vCPU worker node, set `WORKER_CONCURRENCY=2` or `3` to avoid CPU throttling.
4. **Temporary Disk Space**: Ensure the worker host has sufficient temporary disk storage in `/tmp` (or system temp directory) to hold raw and transcoded video files during active processing.
5. **URL and size policy**: Keep `WORKER_ALLOWED_URL_ORIGINS` minimal, prefer HTTPS, and set `WORKER_MAX_INPUT_BYTES`, queue depth, and fetch timeout for the 4-vCPU/~8-GiB shared-host budget. Do not use the worker as a general URL fetcher. The current validation rejects literal private/metadata targets but does not pin DNS answers, so review DNS/rebinding controls at the deployment boundary.

## Troubleshooting

### Worker returns `401 Unauthorized`

- Verify that `WEBHOOK_SECRET` in Ouj Melk Chat's `.env` matches `WEBHOOK_SECRET` in the worker's `.env`.
- Check if special characters in the secret require proper quoting in environment files.

### Ouj Melk Chat never receives webhook callbacks

- Confirm `WEBHOOK_URL` on Ouj Melk Chat points to an externally accessible URL reachable from the worker instance (e.g., `https://ouj-chat.example.com/api/uploads/webhook/processed`).
- When using loopback or private hostnames (`localhost`, `127.0.0.1`), ensure the worker is running on the same host or network namespace.
- Inspect structured worker events such as `worker.callback.rejected` and their bounded `status`/`errorCode` fields.

### Transcoding fails with FFmpeg errors

- Verify FFmpeg and FFprobe are installed and available in `$PATH`:
  ```bash
  ffmpeg -version
  ffprobe -version
  ```
- Check worker logs for detailed FFmpeg error output:
  ```bash
  journalctl -u ouj-chat-worker -f
  # or for Docker
  docker compose -f worker/docker-compose.yaml logs -f
  ```
