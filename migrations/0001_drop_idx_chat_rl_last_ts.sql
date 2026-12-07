-- Migration 0001: 移除 chat_rate_limits 上沒有用到的 last_ts 索引
--
-- 原因:沒有任何查詢以 last_ts 篩選或排序。限流只以主鍵 (ip_hash, date) 做單一
-- INSERT … ON CONFLICT DO UPDATE … RETURNING(functions/api/chat-rate-limit.ts),
-- 這個索引只會讓每次 upsert 多維護一棵 B-tree。
--
-- 本檔不會自動執行。要套用時由維護者手動:
--   npx wrangler d1 migrations apply core-pulse-blog --local
--   npx wrangler d1 migrations apply core-pulse-blog --remote
-- 注意:scripts/apply-chat-schema.sql(既有的手動建表腳本)仍含 CREATE INDEX,
-- 之後若再對同一個 DB 執行它,索引會被重建,需再跑一次本 migration。

DROP INDEX IF EXISTS idx_chat_rl_last_ts;
