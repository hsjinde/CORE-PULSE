---
name: cloudflare-use
description: Use this skill to safely and correctly interact with (read/write) the project's Cloudflare D1 database and R2 storage bucket across different computers. Trigger this whenever the user asks to check the database, query D1, inspect the chat rate-limit table, upload/read files from R2, or verify Cloudflare contents.
---

# Cloudflare Use (D1 & R2)

## What is there

| Resource | Name | Used by the app? |
|---|---|---|
| D1 | `core-pulse-blog` (historical name; binding `core_pulse_blog`) | Yes, only the `chat_rate_limits` table (`functions/api/chat-rate-limit.ts`) |
| R2 | `core-pulse-assets` | No. There is no R2 binding in `wrangler.toml` and no code reads it |

The blog and its write API are gone, but the remote D1 still holds two leftover tables,
`posts` and `login_attempts`. Nothing reads them. Do not drop or modify them unless the user
asks for exactly that.

`chat_rate_limits` columns: `ip_hash`, `date` (UTC `YYYY-MM-DD`), `count`, `last_ts` (unix ms).
[schema.sql](../../../schema.sql) is for bootstrapping a local D1 only; changes to the remote
database go in `migrations/`.

## Before running anything

1. Run from the project root (the directory with `wrangler.toml` and `.env`). The helper scripts
   read `.env` from the current directory.
2. `.env` must have a non-empty `CLOUDFLARE_API_TOKEN`. If it is missing, stop and ask the user to
   create one (Cloudflare Dashboard → My Profile → API Tokens, with Account → D1 → Edit and
   Account → Workers R2 Storage → Edit) and add it to `.env` themselves. Never print the token.
3. Node >= 22 uses `npx wrangler` (v4). Older Node must pin `npx wrangler@3`, because v4 refuses
   to start. The helper scripts choose the right one on their own.

## D1

Both helpers always target the **remote** (production) database.

```powershell
# Query. Prints UTF-8 correctly, whatever the console codepage is
node .claude/skills/cloudflare-use/scripts/d1-query.cjs "SELECT date, COUNT(*) AS ips, SUM(count) AS msgs FROM chat_rate_limits GROUP BY date ORDER BY date DESC LIMIT 7;"

# Run a .sql file. Strips a leading BOM first
node .claude/skills/cloudflare-use/scripts/d1-execute-file.cjs "<path-to-sql-file>"
```

Confirm with the user before any `INSERT` / `UPDATE` / `DELETE` / DDL: it is production data.

For the local dev database, call wrangler directly with `--local` instead of `--remote`:

```powershell
npx wrangler d1 execute core-pulse-blog --local --command="SELECT * FROM chat_rate_limits;"
```

## R2

Wrangler 4 needs `--remote`; without it, object commands silently use local storage. Wrangler 3
targets remote by default and does not list a `--remote` flag, so drop it there.

```powershell
$env:CLOUDFLARE_API_TOKEN = ((Get-Content .env | Where-Object { $_ -match '^CLOUDFLARE_API_TOKEN=' }) -split '=', 2)[1]

npx wrangler r2 object put core-pulse-assets/<key> --file="<local-path>" --remote
npx wrangler r2 object get core-pulse-assets/<key> --file="<local-path>" --remote
```

## Garbled Chinese text (亂碼)

- **Stored data is garbled**: the SQL file was probably written by Windows PowerShell 5.1 with
  `Set-Content -Encoding UTF8` or `Out-File -Encoding utf8`, which prepend a BOM. Run it through
  `d1-execute-file.cjs`, or write the file from Node.js.
- **Only the terminal output is garbled**: the console codepage is not UTF-8 and the data is
  usually fine. Check with `d1-query.cjs` before rewriting anything.
