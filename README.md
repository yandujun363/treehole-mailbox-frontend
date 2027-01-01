# Treehole Mailbox Frontend

只读树洞邮箱前端，配合
[`treehole-mailbox-backend`](https://github.com/yandujun363/treehole-mailbox-backend) 使用。

> 前端没有用户登录认证。请只部署在可信内网，或在反向代理上增加认证。
>
> 它不能发信、回复、转发或管理草稿，只提供收件读取和管理。

## 功能

- 多邮箱首页；邮箱由 email 标识。
- 阅读、搜索、标星、已读状态、归档与恢复。
- 归档页永久删除，需要两次确认。
- 附件和内嵌图片使用后端预提取的 annex 文件，URL 形如 `/files/<mailbox_hash>/annex/...`。
- 常见图片附件可弹窗预览和下载；正文内嵌图片可点击放大，悬停可快捷查看或下载。
- 英文 / 简体中文界面。
- OBS 全屏视图，隐藏发件人信息。

## 环境要求

- Node.js 20+
- 已运行的 `treehole-mailbox-backend`

## 开发

```bash
npm install
cp .env.example .env
npm run dev
```

`.env`：

```env
TREEHOLE_READ_TOKEN=
TREEHOLE_BACKEND_URL=http://127.0.0.1:8787
```

Vite 会代理 `/api` 和 `/files`，并在服务端注入 `Authorization`，浏览器不需要持有 token。

```bash
npm run typecheck
npm run build
```

构建结果在 `build/client/`。

## 部署

把 `build/client/` 的内容复制到 nginx 的 web root：

```nginx
server {
    listen 80;
    server_name <internal-host>;

    root /var/www/treehole;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8787;
        proxy_set_header Authorization "Bearer <read-token>";
        include snippets/reverseproxy/proxy-http.conf;
    }

    location /files/ {
        alias /srv/treehole-mailbox-backend/data/;
        add_header X-Content-Type-Options nosniff always;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

注意：

- `/files/` 的 alias 不经过后端 read token，请放在与前端相同的访问控制之后。
- nginx 用户需要 annex 的读取权限。后端默认创建目录 `0750`、文件 `0640`；可以使用后端组或 ACL。
- 不要把真实 token、域名或服务器路径提交到仓库。

## 邮箱与 URL

- 路由中的邮箱标识是 email 地址，例如 `/mailbox/treehole%40example.com/emails/inbox`。
- OBS：
  - `/obs?mailbox=<email>`：该邮箱最新投稿；
  - `/obs/<email-id>?mailbox=<email>`：指定投稿；
  - `?refresh=10`：刷新间隔，范围 2–60 秒。
- 归档页：`/mailbox/<email>/archived`。

## API

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `GET` | `/api/v1/mailboxes` | 邮箱列表 |
| `GET` | `/api/v1/mailboxes/:email` | 邮箱详情 |
| `GET` | `/api/v1/mailboxes/:email/folders` | 分类 |
| `GET` | `/api/v1/mailboxes/:email/emails` | 列表 / 搜索 |
| `GET` | `/api/v1/mailboxes/:email/emails/:emailId` | 邮件详情 |
| `PUT` | `/api/v1/mailboxes/:email/emails/:emailId` | 已读 / 星标 |
| `POST` | `/api/v1/mailboxes/:email/emails/:emailId/archive` | 归档 |
| `POST` | `/api/v1/mailboxes/:email/emails/:emailId/unarchive` | 恢复 |
| `DELETE` | `/api/v1/mailboxes/:email/emails/:emailId` | 永久删除（仅归档邮件） |
| `GET` | `/api/v1/mailboxes/:email/emails/:emailId/attachments/:attachmentId` | 附件 |
| `GET` | `/files/<mailbox_hash>/annex/...` | annex 文件 |

`:email` 需要 URL 编码。

## 许可

Apache-2.0。基于 [`cloudflare/agentic-inbox`](https://github.com/cloudflare/agentic-inbox)（Apache-2.0）。
