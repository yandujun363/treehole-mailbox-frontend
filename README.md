# Treehole Mailbox Frontend

Standalone read-only treehole viewer for the self-hosted
[`treehole-mailbox-backend`](https://github.com/yandujun363/treehole-mailbox-backend).

> **This is not a general-purpose mail client.**
>
> - It cannot send, reply, forward, or manage drafts.
> - It has no Workers / Durable Objects backend, no AI agent, and no MCP endpoint.
> - It talks only to `treehole-mailbox-backend`'s API and expects nginx (or the
>   Vite dev proxy) to inject the read token and serve `/files/`.

Upstream project: [`cloudflare/agentic-inbox`](https://github.com/cloudflare/agentic-inbox)
(Apache-2.0). This repository is the former `treehole-readonly` branch, split
out into its own repository and adapted to the multi-mailbox backend.

## Security warning: no user authentication

This frontend has **no built-in login, session, or per-user authorization**.
Anyone who can reach the deployed origin can read every submission, change
read/star flags, archive or restore mail, and permanently delete archived mail.
The backend read token is injected by the reverse proxy; it is not user
authentication.

Deploy only on a trusted internal network, or add authentication in front of
it (reverse proxy, SSO, access gateway). **Do not expose it to the public
internet as-is.**

## Features

- Multiple mailboxes: the home page lists all mailboxes exposed by the backend;
  each mailbox has its own categories and submissions.
- Receive-only mailbox UI with read/star, archive/restore, and
  double-confirmed permanent delete on the archive page.
- Attachments and inline images use the backend's pre-extracted annex files.
  Attachment objects carry a `url` such as
  `/files/<mailbox_hash>/annex/<category>/<yyyy>/<mm>/<hash>.<ext>`, which
  nginx can serve directly with `alias`.
- Static SPA (`ssr: false`), ready to serve from nginx.
- English / Chinese UI (lightweight built-in i18n, no runtime dependency).
- OBS browser-source view that reuses the normal reading pane in full screen
  and hides the sender header.

## What changed from upstream

- **Removed** sending: compose, reply, reply-all, forward, drafts, SMTP/Email
  Service bindings, and the send routes.
- **Removed** the Workers backend (`workers/`), Durable Objects, R2/D1 bindings,
  AI agent, MCP, and mailbox settings.
- **Removed** threads, moving between folders, and draft handling.
- **Replaced the inbox delete action with archive**: archiving hides a
  submission from the inbox. A permanent delete action exists only inside the
  archive page and requires two native confirmations.
- Converted the app from SSR to a static SPA (`ssr: false`).
- Reworked folders to be the backend's operator-managed categories. `inbox`
  means all categories; `uncategorized` is the fallback.
- Adapted the API client to `treehole-mailbox-backend`.
- Added English / Chinese UI.
- Added the OBS view and per-message OBS URL copy.
- Supports multiple mailboxes and annex static URLs.

## Requirements

- Node.js 20+
- A running `treehole-mailbox-backend` (default `http://127.0.0.1:8787`)

## Development

```bash
npm install
cp .env.example .env
# If the backend has TREEHOLE_READ_TOKEN set:
# TREEHOLE_READ_TOKEN=...
npm run dev
```

Vite proxies `/api` and `/files` to `TREEHOLE_BACKEND_URL` (default
`http://127.0.0.1:8787`) and adds the `Authorization` header when
`TREEHOLE_READ_TOKEN` is present. The API client always talks to the
same-origin `/api/v1` prefix, and the annex URLs are same-origin `/files/...`,
so the browser never needs the token.

Typecheck and build:

```bash
npm run typecheck
npm run build
```

The static output is in `build/client/`.

## Deployment

Copy the contents of `build/client/` to the web root and let nginx serve the
SPA fallback:

```nginx
server {
    listen 80;
    server_name <internal-host>;

    root /var/www/<internal-host>;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8787;
        # The read token stays on the server side.
        proxy_set_header Authorization "Bearer <read-token>";
        include snippets/reverseproxy/proxy-http.conf;
    }

    # Recommended: let nginx serve pre-extracted annex files directly.
    # The backend's annex extension allowlist avoids html/svg/js active content.
    location /files/ {
        alias /srv/treehole-mailbox-backend/data/;
        add_header X-Content-Type-Options nosniff always;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Notes:

- The backend's read API expects `Authorization: Bearer <TREEHOLE_READ_TOKEN>`.
  Inject it at the reverse proxy so API requests work.
- `location /files/ { alias ...; }` bypasses the backend read token. Put the
  whole internal origin behind authentication, or proxy `/files/` to the
  backend (which then checks the injected token) instead of aliasing it.
- The nginx user also needs read permission for the annex files. The backend
  creates directories/files as group-readable by default (`0750` / `0640`);
  add the nginx user to the backend group or use ACLs. See the backend's
  deployment documentation.
- Never commit real tokens, hostnames, or server paths to this repository.
- The public submission endpoint belongs to the backend's own nginx
  configuration; this frontend is only for the internal read view.

## Multi-mailbox

- `/` lists every mailbox returned by `GET /api/v1/mailboxes`.
- Opening a mailbox shows its own categories and submissions.
- The sidebar's back button returns to the mailbox list.
- OBS supports an explicit mailbox:
  - `/obs?mailbox=<mailbox-id>` — latest submission in that mailbox.
  - `/obs/<email-id>?mailbox=<mailbox-id>` — one specific submission.
  - `?refresh=10` changes the poll interval in seconds (2–60).
- The **Copy OBS URL** action includes the current mailbox ID, so pinned OBS
  URLs remain unambiguous when the backend manages several treeholes.

## i18n

- Languages: English and Simplified Chinese.
- The first visit follows the browser language; the choice is stored in
  `localStorage` under `treehole.locale`.
- Switch languages from the button in the top-right of the mailbox header.

## Archive page

- `/mailbox/<mailbox-id>/archived` lists archived submissions.
- Each archived row can be restored (unarchived) or permanently deleted.
- Opening a row shows the archived message in the normal reading pane.
- Permanent delete is available only in the archive page, both from the row
  action and from the message toolbar. It asks for two native `confirm()`
  dialogs before calling the API. Deleting removes the raw `.eml` file, the
  index row, and no-longer-referenced annex files on the backend.
- Archived submissions are hidden from the normal inbox, category counts and
  the `/obs` latest view. They remain reachable by direct message ID.

## OBS view

- `/obs` — latest submission, refreshed every 5 seconds by default.
- `/obs/<email-id>` — one specific submission.
- `/obs?mailbox=<mailbox-id>` — select a mailbox when several are configured.
- `/obs?refresh=10` — change the poll interval in seconds (2–60).

The view reuses the normal mailbox reading components (subject header, message
body, attachments) in a full-screen layout. It hides the sender header block
containing From / To / date, so submitter details are not shown on stream.
SPA fallback (`try_files ... /index.html`) is required for `/obs`.

## API routes used

| Method | Path | Use |
| --- | --- | --- |
| `GET` | `/api/v1/mailboxes` | mailbox list |
| `GET` | `/api/v1/mailboxes/:id` | mailbox details |
| `GET` | `/api/v1/mailboxes/:id/folders` | categories |
| `GET` | `/api/v1/mailboxes/:id/emails` | list / search |
| `GET` | `/api/v1/mailboxes/:id/emails/:emailId` | detail (includes annex attachment URLs) |
| `PUT` | `/api/v1/mailboxes/:id/emails/:emailId` | read / star flags |
| `POST` | `/api/v1/mailboxes/:id/emails/:emailId/archive` | archive (hide) |
| `POST` | `/api/v1/mailboxes/:id/emails/:emailId/unarchive` | restore from archive |
| `DELETE` | `/api/v1/mailboxes/:id/emails/:emailId` | permanent delete (archived mail only) |
| `GET` | `/api/v1/mailboxes/:id/emails/:emailId/attachments/:attachmentId` | attachment fallback |
| `GET` | `/files/<mailbox_hash>/annex/...` | pre-extracted annex files (static or backend) |

Archived listings use `GET /api/v1/mailboxes/:id/emails?archived=1`.
The backend is receive-only; this app has no send endpoints.

## License

Apache-2.0. Derived from [`cloudflare/agentic-inbox`](https://github.com/cloudflare/agentic-inbox),
which is also Apache-2.0. See [`LICENSE`](LICENSE).
