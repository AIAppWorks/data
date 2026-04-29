-- 为 data_sources 表增加 user_id，用于与当前用户关联（GitHub 鉴权后按用户隔离）
-- 若表已存在且无 user_id，执行此 SQL

ALTER TABLE data_sources ADD COLUMN user_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_data_sources_user ON data_sources(user_id);
