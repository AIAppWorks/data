-- 用户自定义模型配置表（配置页「模型列表」）
-- 请在本项目中执行此 SQL 创建表后再使用 /api/user/models 接口

CREATE TABLE user_models (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    remark TEXT,
    vendor TEXT,
    model_name TEXT,
    base_url TEXT,
    token_limit INTEGER,
    price_per_1k REAL,
    added_by TEXT,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_user_models_user ON user_models(user_id);


CREATE TABLE data_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    config TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);