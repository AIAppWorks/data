-- 数据源表（添加数据源接口使用，鉴权后按 user_id 归属）
-- 若项目中尚无此表，请执行此 SQL

CREATE TABLE data_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL,
    config TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_data_sources_user ON data_sources(user_id);
