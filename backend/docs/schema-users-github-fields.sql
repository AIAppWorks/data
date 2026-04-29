-- 为 users 表增加 GitHub 登录相关字段（callback 写入用户信息时需要）
-- 若表已存在，在项目中执行此 SQL 即可

ALTER TABLE users ADD COLUMN avatar TEXT;
ALTER TABLE users ADD COLUMN github_id INTEGER;
