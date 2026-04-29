-- 为 users 表增加 html_url（GitHub 个人主页 URL）
-- 若表已存在，执行此 SQL

ALTER TABLE users ADD COLUMN html_url TEXT;
