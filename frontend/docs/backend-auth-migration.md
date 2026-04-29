# 剔除游客登录、全面改用 GitHub 鉴权 —— 后端接口调整说明

前端将**不再**通过「游客 user_id」标识用户（不再传 `X-User-Id`、路径/查询/体中的 `user_id`），改为**完全依赖 GitHub 登录**：请求头携带 `Authorization: Bearer <access_token>`（或你们约定的 Cookie/Session），后端从 token 解析出当前用户身份。

以下列出所有当前依赖「用户 id」的后端接口，以及需要做的调整。调整原则：**不再信任、不再使用前端传来的 user_id / X-User-Id；统一从鉴权 token/session 中解析出当前用户 id**。

---

## 一、鉴权约定（后端统一）

- **请求头**：`Authorization: Bearer <access_token>`（GitHub OAuth 或你们颁发的 JWT）。
- **用户身份**：后端通过验证 token，得到当前用户 id（如 GitHub 的 sub、或你们 users 表的主键），后续所有「按用户隔离」的逻辑都用这个 id，**不再读取**：
  - 请求头 `X-User-Id`
  - URL 路径中的 `users/:userId`
  - 查询参数 `user_id`
  - 请求体中的 `user_id`
- **未登录**：无 token 或 token 无效时返回 **401**，前端跳转登录。

---

## 二、需要调整的接口清单

### 1. 用户注册（游客注册可废弃）

| 当前 | 调整后 |
|------|--------|
| `POST /api/users/register` | **可下线或改语义**。原请求体：`{ user_id, username }`，用于「游客首次访问时注册」。改用 GitHub 登录后，建议：要么删除该接口；要么改为「根据 token 确保当前用户在你们 users 表存在」（无请求体或仅可选 nickname），用户 id 来自 token，不来自 body。 |

---

### 2. 文件树（目录树）

| 当前 | 调整后 |
|------|--------|
| `GET /api/users/:user_id/file-tree` | 改为 **`GET /api/user/file-tree`** 或 **`GET /api/file-tree`**。路径中**不再**带 `user_id`，当前用户从 token 解析。响应格式不变（如 `{ file_tree: [...] }`）。 |
| `PUT /api/users/:user_id/file-tree` | 改为 **`PUT /api/user/file-tree`** 或 **`PUT /api/file-tree`**。路径中**不再**带 `user_id`，当前用户从 token 解析；请求体仍为 `{ file_tree: [...] }`，归属到 token 对应用户。 |

---

### 3. 数据源

| 当前 | 调整后 |
|------|--------|
| `POST /api/data-sources` | 请求体保持不变：`{ type, config }`。**不再**依赖请求头 `X-User-Id`。后端从 token 解析当前用户，将 `data_sources` 与该用户关联（若表中有 user_id 字段则写入对应用户 id）。 |
| `GET /api/data-sources/:dataSourceId/tables` | 路径不变。**不再**依赖 `X-User-Id`。后端从 token 解析当前用户，校验该 `dataSourceId` 属于当前用户后再查表、连库、返回表列表；否则 403。 |

---

### 4. 文件（Excel 表数据）

| 当前 | 调整后 |
|------|--------|
| `POST /api/files` | 请求体改为 **仅** `{ content }`（或保持 content 可选）。**不再**接收、不使用 body 中的 `user_id`。当前用户从 token 解析，新建文件归属该用户。 |
| `GET /api/files/:file_id?user_id=xxx` | 改为 **`GET /api/files/:file_id`**，**去掉**查询参数 `user_id`。当前用户从 token 解析，只允许查询属于该用户的文件，否则 403/404。 |
| `GET /api/files/:file_id/schema?user_id=xxx` | 改为 **`GET /api/files/:file_id/schema`**，**去掉** `user_id`。当前用户从 token 解析，仅允许访问自己的文件。 |
| `PATCH /api/files/:file_id` | 请求体改为 **仅** `{ content }`。**不再**接收、不使用 body 中的 `user_id`。当前用户从 token 解析，仅允许更新自己的文件。 |
| `DELETE /api/files/:file_id?user_id=xxx` | 改为 **`DELETE /api/files/:file_id`**，**去掉**查询参数 `user_id`。当前用户从 token 解析，仅允许删除自己的文件。 |

---

### 5. 洞察对话（PandasAI 问答）

| 当前 | 调整后 |
|------|--------|
| `POST /api/insight/chat` | 请求体改为 **仅** `{ file_id, question }`。**不再**接收、不使用 body 中的 `user_id`。当前用户从 token 解析，并校验 `file_id` 属于该用户后再执行问答。 |

---

### 6. 图表 Series（后端计算）

| 当前 | 调整后 |
|------|--------|
| `POST /api/chart/series` | 请求体保持不变（如 `file_id`, `chart_type`, `x_axis_columns`, `y_axis_columns` 等）。**不再**依赖请求头 `X-User-Id`。当前用户从 token 解析，校验 `file_id` 属于该用户后再计算、返回。 |

---

### 7. 埋点上报

| 当前 | 调整后 |
|------|--------|
| `POST /api/event-log` | 请求体当前为 `{ user_id, events: [...] }`。改为**不再**信任 body 中的 `user_id`；可从 token 解析当前用户 id 写入日志或忽略（仅按 token 用户统计）。若未登录可不上报或丢弃。 |

---

## 三、可选：当前用户信息接口

为方便前端展示「当前登录用户」，可增加：

- **`GET /api/user` 或 `GET /api/me`**  
  - 请求头：`Authorization: Bearer <token>`  
  - 响应：当前用户信息，如 `{ id, username, avatar_url }`（id 即后端用于隔离数据的用户主键）。  
  - 未登录返回 401。

前端可用该接口在 Header 显示用户名/头像，并判断是否已登录。

---

## 四、小结表（给后端对照改）

| 接口 | 当前鉴权/传参 | 调整要点 |
|------|----------------|----------|
| POST users/register | body: user_id | 下线或改为「按 token 确保用户存在」，不再用 body 的 user_id |
| GET users/:user_id/file-tree | 路径 user_id + X-User-Id | 路径改为 /user/file-tree 或 /file-tree，用户从 token 取 |
| PUT users/:user_id/file-tree | 路径 user_id + X-User-Id | 同上 |
| POST data-sources | X-User-Id | 用户从 token 取，与数据源关联 |
| GET data-sources/:id/tables | X-User-Id | 用户从 token 取，校验数据源归属 |
| POST files | body: user_id | 去掉 user_id，用户从 token 取 |
| GET files/:id | query: user_id + X-User-Id | 去掉 user_id，用户从 token 取 |
| GET files/:id/schema | query: user_id | 去掉 user_id，用户从 token 取 |
| PATCH files/:id | body: user_id | 去掉 user_id，用户从 token 取 |
| DELETE files/:id | query: user_id | 去掉 user_id，用户从 token 取 |
| POST insight/chat | body: user_id | 去掉 user_id，用户从 token 取 |
| POST chart/series | X-User-Id | 用户从 token 取，校验 file_id 归属 |
| POST event-log | body: user_id + X-User-Id | 不再信任 user_id，可按 token 用户写日志 |

以上接口全部改为「从 GitHub 登录 token 解析当前用户」，即可剔除游客传用户 id 的方式，完全走 GitHub 鉴权。
