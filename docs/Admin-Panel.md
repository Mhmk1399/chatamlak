# Admin Panel

Chat **owners** and **admins** can open the Admin Panel. The main menu shows the three sections used most often.

- **Dashboard** shows how many people are online and how busy the chats have been.
- **Users** lets you find an account and edit its details.
- **Chats** lets you find and manage conversations, groups and channels.

Expand **Advanced tools** in the menu to reach **Actions**, **Services**, **Settings** and **Logs**. Collapse it again to keep everyday tasks in view. Opening this section does not grant any additional permissions.

## User Roles

- **Owner**: Full access to admin panel and all features
- **Admin**: Limited access to admin panel
- **User**: Regular user with no admin access

:::warning

Only one user with owner role can exist at a time.

:::

## Accessing the Admin Panel

There are two primary ways to grant an account **owner** or **admin** privileges:

### Option 1: Native CLI (VPS & Shell Deployments)

1. Check the current command syntax from the repository root:

   ```sh
   npm --prefix server run db:user:create -- --help
   npm --prefix server run db:user:edit -- --help
   ```

2. Create an account with the required fields and role, or edit an existing account. For example, **after stopping all writers**, grant an existing account the admin role:

   ```sh
   npm --prefix server run db:user:edit -- your_username --role admin --offline
   ```

   When the local server is running, omit `--offline` and configure `ADMIN_API_TOKEN` privately so the CLI can use the admin API. The commands accept arguments; they do not provide the historical SQL scripts' interactive prompts. Deployment-menu support depends on the installed script version.

3. Start the application if stopped, log in with the promoted account, and open **Admin Panel** from the sidebar. See [Database Commands](./Database-Commands.md) for online/offline behavior.

### Option 2: Emergency Admin & Owner Claim (PaaS & Web UI)

For deployments on PaaS providers (such as Render, Railway, or Fly.io) or container platforms where terminal access is unavailable, authenticated users can claim privileges directly via the web UI:

1. Configure `ADMIN_API_TOKEN` in your environment variables (e.g., in your PaaS dashboard settings). If not set, Ouj Melk Chat auto-generates a token on first boot and saves it in `.env`.
2. Log in to your registered user account.
3. Open your browser and navigate directly to `/admin`.
4. Enter the `ADMIN_API_TOKEN` in the Emergency Admin Access prompt.
5. Click **Claim Privileges**.

:::info Privilege Promotion Rules
- **First Claim (Owner)**: If no user currently holds the **owner** role, the claiming user is promoted to **owner**.
- **Subsequent Claims (Admin)**: If an owner already exists, claiming privileges promotes the user to **admin**.
:::

:::warning HTTPS Required
Emergency Admin Claim requires a secure connection (HTTPS) or local loopback (`localhost`, `127.0.0.1`, or `::1`). Unencrypted HTTP connections on remote hosts will block the claim feature.
:::

:::danger Security Caution
Do not share `ADMIN_API_TOKEN` and keep it private. Anyone can access the admin panel by using this token.
:::

## Dashboard Tab

The dashboard shows total users, users online now, the combined number of groups and channels, and messages sent in the last 24 hours. The message count covers a rolling 24-hour period.

Expand **More statistics and server resources** on the dashboard for the group and channel counts, uploaded files, active sessions and server resource usage. You can close the details without leaving the dashboard.

## Users Tab

Find the account by username. Use **Edit** on its row to change account details. Open **More actions** for role changes, blocking or unblocking access, and deleting the account. Available actions depend on your permissions and the selected account.

Before confirming a deletion, check the **@username** in the dialog. The prompts follow the panel language and the username stays as entered. To suspend access temporarily, choose **Ban** instead. You can undo a ban by choosing **Unban**.

### Features

- **View All Users**: Paginated List with sorting and filtering
- **Create Users**: Create new accounts with username, nickname, password
- **Edit Users**: 
  - Update username, nickname, avatar
  - Reset password inline
  - Change user role (admin/user)
  - Ban/unban users
- **Delete Users**: Permanently remove user accounts
- **Search & Filter**: Searching and filtering across the entire users dataset

### Fill a new user's nickname from a contact

In the **New user** form, the optional **Fill from contacts** controls fill only **Nickname**:

- **Choose contact** opens the browser's contact picker only after your click and requests the name of one selected contact. Direct selection requires HTTPS, a top-level page and browser support, typically Chrome on Android; iPhone and desktop support is not guaranteed. See [Chrome's Contact Picker guidance](https://developer.chrome.com/docs/capabilities/web-apis/contact-picker).
- **Contact file (.vcf)** reads one UTF-8 vCard locally, up to **256 KiB**. Only its `FN`/`N` name fields are used; multi-contact files are not accepted.

Review the imported nickname and shorten it if it exceeds the configured nickname limit. Enter the username and password yourself, then explicitly choose **Create user**. Selecting a contact does not create an account, import a phone number or map an existing identity. Cancelling, denied access or an unsupported browser leaves manual entry available.

The application does not upload or retain the contact file, phone numbers or address book. Only the reviewed name becomes the ordinary nickname when you explicitly submit the existing create-user form. The existing API and administrative permissions apply.

## Chats Tab

Manage DMs, groups, and channels:

### Features

- **View All Chats**: Paginated list with type, member count, message count, and creation date
- **Create Chats**: Create a new group or channel
- **Edit Chats**: Update chat metadata and its ownership
- **Delete Chats**: Permanently remove chats and all associated messages
- **Search & Filter**: Searching and filtering across all groups and channels
- **Sorting**: Sort by Name, Type, Visibility, Created Date, Member Count, or Message Count
- **Member Management**: View and modify chat membership
- **Auto-Add New Users**: Automatically add newly registered user accounts to public chats

## Services Tab

Health cards for backend services (Media worker, Telegram connection, Storage driver):

- **Media worker**: worker reachability and queue status.
- **Telegram connection**: Telegram account connection status for remote channels with a setup feature to establish the connection.
- **Storage**: active storage driver status.

## Settings Tab

Configure runtime settings through the UI (replaces most `.env` variables):

### Categories

#### General

- Debug logging
- Sign up {Public Server}

#### File Upload

- File upload feature enabled
- Max file size per upload
- Max total size per message
- Max files per message
- Video transcoding enabled

#### Message Retention

- File retention period (days)
- Text message retention period (days)

#### Limits

- Max message length (characters)
- Max username length
- Max nickname length

#### Client Behavior

- Message fetch limits
- Message page size
- Cache TTL
- Chat list refresh interval
- Connection health check interval
- SSE reconnect delay
- Search max results
- Pending text message timeout
- Pending file message timeout
- Pending retry interval
- Pending status check interval

#### Storage (Object Storage & Worker)

- Presigned URL expiry in seconds — restart required
- Auto-configure bucket CORS — restart required
- External media worker URL (nullable, live)
- Worker fallback timeout in ms (live)

#### Realtime (restart required)

- WebSocket heartbeat interval in ms
- WebSocket heartbeat timeout in ms

#### Remote Channel

- Remote Channel feature enabled
- Allow UI toggle for channel owners
- Allow media streaming option
- Tick mode
- Polling and queue configuration

#### Proxies

- Push notification proxy URL (nullable) — restart required
- Object storage proxy URL (nullable) — restart required
- Telegram proxy URL (nullable) — restart required
- Ouj Melk Chat server-to-server proxy URL (nullable, live)

#### Calls

- Calls master toggle (live)
- Video calls toggle (live)
- Max call duration in minutes (0 = unlimited) — restart required

#### Secrets (owner-only)

- Read-only system secrets: Remote channel tick secret, Worker webhook secret, Admin API token. Visible only to the server owner, never to admins.

:::info Environment Override

[Environment variables](./Environment-Variables.md) in `.env` take precedence over database settings. Locked fields indicate an env override is active.

:::

## Logs Tab

View audit logs and system logs:

### Audit Logs

Database-backed logs of admin actions:

- User CRUD operations
- Chat CRUD operations
- Settings changes
- System actions

Each entry includes:
- Timestamp
- Actor (who performed the action)
- Action type and description
- Affected entities

### System Logs

Aggregated logs from multiple sources:
- Systemd journal (if running via systemd)
- Direct log files

## Actions Tab

Perform system administration tasks:

### Database Operations

**Backup**
- Open **Advanced tools → Actions → Backup database**. The download requires the owner role and separate operator authentication.
- The MongoDB archive contains database records, attachment metadata and encryption-key material in gzip-compressed Extended JSON (`.json.gz`). Store it privately and back up the actual files from local storage or S3 separately.

**Restore**
- Online MongoDB restore returns HTTP `409` and an offline CLI instruction.
- Stop all application writers, then use `npm --prefix server run db:restore -- --file ./backups/ouj.backup.json.gz --yes --offline`.
- After restore, run `npm --prefix server run db:check` before restarting traffic.

**Database checks**
- MongoDB does not use SQLite/PostgreSQL `VACUUM`.
- Use the current MongoDB data/index checks and provider maintenance tools. Historical `.db`/`.dump` files are legacy import sources, not native MongoDB restore archives.

See [Database Commands](./Database-Commands.md) and [MongoDB](./MongoDB.md) for backup formats, import and recovery boundaries.

### System Control

**Version Check**
- Check current installed version
- Compare with latest GitHub release
- See if update is available

**Restart/Stop Service and Reload Nginx**

These host-level actions are disabled inside the Chat application and report `managedBy: "infrastructure"`. Use a separately authenticated deployment/operations channel. The default Compose file does not mount the Docker socket, and the application user must not receive `sudo`/Docker-daemon access.

High-risk database maintenance that remains available requires the owner role plus a separate operator step-up token. MongoDB restore/delete stays offline. See [Sprint 1 handoff](./platform/CHAT_SPRINT_1_HANDOFF.md) before rollout.

### Danger Zone

**Clear All Messages**
- Delete all messages from all chats
- Preserves chat structure and membership
- Preserves user accounts
- Irreversible operation

**Reset Database**
- Clears users, chats, messages, sessions, and stored message files while preserving the schema and runtime settings
- Irreversible operation

:::danger Irreversible Actions

Danger Zone actions cannot be undone. Always create a backup before proceeding.

:::

## Disabling the Admin Panel

To completely disable the admin panel:

```bash
# In .env
ADMIN_PANEL=false
```

When disabled:
- Admin button hidden from UI
- Admin API endpoints return 403
- Existing owner and admin accounts remain but cannot access panel

## Security Notes

- Admin API uses a separate authentication token (`ADMIN_API_TOKEN`)
- Auto-generated on first run and saved to `.env` (or configured via environment variables in PaaS hosts like Render)
- Emergency admin claim endpoint (`/api/admin/claim`) verifies tokens using timing-safe comparisons and enforces HTTPS/localhost security
- Admin endpoints are localhost-only by default or restricted to authenticated admins
- All admin actions and emergency claims are logged for audit trail
- Rate limiting applies (1000 req/15min as of v0.11.1)

## CLI Alternative

Native MongoDB commands cover account, chat and file administration. From the repository root, inspect the argument syntax before making changes:

```sh
npm --prefix server run db:user:create -- --help
npm --prefix server run db:user:edit -- --help
npm --prefix server run db:user:delete -- --help
npm --prefix server run db:chat:create -- --help
npm --prefix server run db:chat:edit -- --help
npm --prefix server run db:file:delete -- --help
npm --prefix server run db:check
npm --prefix server run db:inspect -- --limit 25
```

User/chat/file mutations use the running local server with `ADMIN_API_TOKEN`, or require `--offline` after all writers stop. Deletion additionally requires `--yes` or `-y`. Whole-database restore always requires an archive path plus `--yes --offline`; it cannot be performed through the running MongoDB Admin Panel.

See [Database Commands](./Database-Commands.md) for the full CLI reference and [MongoDB](./MongoDB.md) for backup and migration.

