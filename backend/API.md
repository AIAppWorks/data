# DataDeepInsightApi 接口文档

基础 URL：`http://localhost:8090`（或部署域名）。所有业务接口前缀：`/api`。

---

## 响应格式规范

所有接口统一使用以下结构返回：

- **成功**：`{ "code": 0, "message": "success", "data": <业务数据> }`，其中 `data` 为真实业务数据（对象或数组等）。
- **错误**：`{ "code": <HTTP 状态码>, "message": "<错误详情>", "data": null }`，由全局异常处理返回。

文档中「响应」均指 `data` 字段内容；实际 HTTP 响应体为上述包装格式。

**鉴权约定**：已剔除游客登录，**仅支持 GitHub 登录**。除登录/回调与 health 外，所有业务接口均需在请求头携带 **`Authorization: Bearer <JWT>`**（登录后前端保存的 token）。后端从 token 解析当前用户身份（与 `users.user_id` 一致，GitHub 登录时为 `str(github_id)`），**不再使用**请求头 `X-User-Id`、路径/查询/请求体中的 `user_id`。无 token 或 token 无效返回 401。

**说明**：以下认证接口为 **302 重定向**，不返回 JSON 包装格式。

---

## 认证（GitHub OAuth 2.0）

前端跳转用户到 `/api/auth/github`，由后端重定向到 GitHub 授权页；用户授权后 GitHub 访问 `/api/callback`，后端用 `code` 换 `access_token` 并重定向回前端，前端从 URL 中取 `token` 使用。

**环境变量**：

- `GITHUB_CLIENT_ID`：GitHub OAuth App Client ID（必填）
- `GITHUB_CLIENT_SECRET`：GitHub OAuth App Client Secret（必填）
- `SITE_URL`：站点根 URL，用于拼 `redirect_uri`（默认 `https://www.datadeepinsight.com`）
- `REDIRECT_AFTER_LOGIN`：登录成功后跳转地址（不填则用 `SITE_URL`）

在 [GitHub Developer Settings](https://github.com/settings/developers) 中创建 OAuth App，**Authorization callback URL** 填：`https://www.datadeepinsight.com/api/auth/callback`（或你的 `SITE_URL + /api/auth/callback`）。

### 1. 发起 GitHub 登录

- **GET** `/api/auth/github`
- **说明**：无请求体、无查询参数。后端生成 GitHub OAuth 授权 URL 并 **302 重定向** 到 `https://github.com/login/oauth/authorize?...`。
- **前端用法**：`window.location.href = "https://www.datadeepinsight.com/api/auth/github";`
- **错误**：未配置 `GITHUB_CLIENT_ID` 时返回 503。

### 2. OAuth 回调（后端处理，无需前端直接请求）

- **GET** `/api/auth/callback`
- **说明**：由 GitHub 在用户授权后带 `code`（及 `state`）访问。后端用 `code` 向 GitHub 换取 `access_token`，然后 **302 重定向** 到前端地址，并在 URL 中附带 `token=<access_token>`（或失败时 `error=...`）。
- **重定向示例**：`{REDIRECT_AFTER_LOGIN 或 SITE_URL}?token=gho_xxxx`
- **错误**：缺少 `code` 时 400；GitHub 返回错误时 400/502；未配置 OAuth 时 503。

---

## 1. 用户

### 1.1 按 token 确保当前用户存在（注册/同步）

- **POST** `/api/users/register`
- **请求头**：`Authorization: Bearer <JWT>`（必填）
- **请求体**：无（或可选字段，后端不依赖）
- **说明**：根据 JWT 解析当前用户；若该用户在 `users` 表中不存在则创建并初始化「示例数据」文件夹及两个示例文件（来自 demo），若已存在则直接返回用户信息。用户 id 来自 token（GitHub 登录时为 `str(github_id)`），不再从 body 传 `user_id`。
- **响应**：用户对象（含 `user_id`, `username`, `file_tree`, `create_time` 等）
- **错误**：401 未提供或无效 token

---

### 1.2 获取当前用户目录树

- **GET** `/api/user/file-tree`
- **请求头**：`Authorization: Bearer <JWT>`
- **说明**：当前用户从 token 解析，路径中不再带 `user_id`。
- **响应**：`data` 为 `{ "file_tree": [...] }`，为目录树 JSON 数组（结构见下）

---

### 1.3 更新当前用户目录树

- **PUT** `/api/user/file-tree`
- **请求头**：`Authorization: Bearer <JWT>`
- **请求体**：传完整目录树，覆盖保存

| 字段       | 类型  | 说明 |
|------------|-------|------|
| file_tree  | array | 目录树数组，见下方推荐结构 |

**目录树推荐结构示例：**

- 根为数组，每项为节点。
- 文件夹：`name`, `type: "folder"`, `children`（数组，可嵌套）。
- 文件：`file_id`, `name`, `type: "file"`（无 `children`）。
- **数据库节点**：`id`（前端节点唯一标识）、`name`、`type: "database"`、`db_type`（如 `mysql`）、**`data_source_id`**（必填，为「添加数据源」接口返回的 id）、可选 `connection_info`、`children`（可为空数组）。

```json
[
  {
    "name": "",
    "type": "folder",
    "children": [
      {
        "name": "数据分析",
        "type": "folder",
        "children": [
          {
            "file_id": "file_123",
            "name": "销售报表",
            "type": "file"
          }
        ]
      }
    ]
  }
]
```

- **响应**：`data` 为 `{ "file_tree": <与请求一致> }`

---

### 1.4 添加数据源

- **POST** `/api/data-sources`
- **请求头**：`Authorization: Bearer <JWT>`
- **请求体**

| 字段   | 类型   | 必填 | 说明 |
|--------|--------|------|------|
| type   | string | 是   | 数据源类型，如 `mysql`、`postgresql` |
| config | string | 是   | 连接配置的 **JSON 字符串**，建议含 `name`、`host`、`port`、`dbname`、`user`、`password` |

- **响应**：`data` 为 `{ "id": <自增主键> }`，前端将该 id 作为文件树中 database 节点的 `data_source_id` 使用。
- **错误**：400 缺少 type/config 或 config 非合法 JSON；401 未提供或无效 token。

```json
// 请求
{
  "type": "mysql",
  "config": "{\"name\":\"本地MySQL\",\"host\":\"127.0.0.1\",\"port\":3306,\"dbname\":\"mydb\",\"user\":\"root\",\"password\":\"xxx\"}"
}

// 响应（data 内容）
{ "id": 1 }
```

---

### 1.5 获取数据库下的表列表

- **GET** `/api/data-sources/{data_source_id}/tables` 或 **GET** `/api/databases/{data_source_id}/tables`
- **说明**：根据数据源 id 查 `data_sources.config` 连接库并返回该库下所有表。当前用户从 JWT 解析，仅允许访问归属自己的数据源，否则 403。
- **请求头**：`Authorization: Bearer <JWT>`
- **路径参数**：`data_source_id` 为整数，对应 `data_sources` 表主键。
- **响应**：`data` 为表对象数组，每项 `{ "id": "t_<表名>", "name": "<表名>" }`。
- **错误**：401 未提供或无效 token；403 数据源不属于当前用户；404 数据源不存在；400 不支持的数据库类型；502 连接数据库失败。

```json
// 响应（data 内容）
[
  { "id": "t_users", "name": "users" },
  { "id": "t_orders", "name": "orders" }
]
```

---

### 1.6 获取数据源下表内容与 schema

当用户点击数据库下的表时，前端调用以下接口获取表数据（只读，不支持保存）。

#### 获取表内容

- **GET** `/api/table/{data_source_id}/{table_id}`
- **请求头**：`Authorization: Bearer <JWT>`
- **路径参数**：`data_source_id` 为数据源主键；`table_id` 为表唯一标识，来自表列表的 `id`（如 `t_cla`）。
- **响应**：`data` 包含 `content`（JSON 字符串，FortuneSheet 格式）和 `schema`（列类型数组）。
- **错误**：401 / 403 / 404 / 502

#### 获取表 schema

- **GET** `/api/table/{data_source_id}/{table_id}/schema`
- **请求头**：`Authorization: Bearer <JWT>`
- **响应**：`data` 为 `{ "schema": [ { "name": "列名", "type": "number"|"category"|"percent"|"amount"|"id"|"rank"|"datetime" } ] }`

---

## 2. 文件（内容存本地磁盘）

表结构：`files(id, user_id, file_name, sheet_arr, file_size, analysis_markdown, analysis_metrics, analysis_time, analysis_status, create_time, update_time)`。**文件内容（Excel 数据 JSON）不存数据库，存本地磁盘**：`storage/files/{file_id}.json`。

| 字段               | 类型     | 说明 |
|--------------------|----------|------|
| file_name          | TEXT     | 文件名 |
| sheet_arr          | TEXT     | 所有 sheet（JSON 数组字符串） |
| file_size          | INTEGER  | 文件大小（字节） |
| analysis_status    | TEXT     | 洞察状态：`undo` 未开始洞察，`doing` 正在洞察，`done` 洞察完成（默认 `undo`） |

### 2.1 创建文件

- **POST** `/api/files`
- **说明**：当前用户从 JWT 解析，新建文件归属该用户；请求体不再传 `user_id`。
- **请求体**

| 字段      | 类型   | 必填 | 说明 |
|-----------|--------|------|------|
| user_id   | string | 否   | 已废弃，当前用户从 JWT 解析 |
| file_name | string | 是   | 文件名 |
| sheet_arr | string | 否   | 所有 sheet（JSON 字符串），不传则 `"[]"` |
| content   | string | 否   | Excel 数据（JSON），不传则 `"{}"`，写入本地磁盘 |
| file_size | int    | 否   | 不传则按 content 长度计算 |

- **响应**：`data` 为文件元数据对象（含 `id`, `user_id`, `file_name`, `sheet_arr`, `file_size`, `create_time`, `update_time` 等）
- **错误**：`404` — user 不存在

---

### 2.2 获取文件（含 content 与 schema）

- **GET** `/api/files/{file_id}`
- **说明**：当前用户从 JWT 解析，仅允许访问自己的文件；不再使用查询参数 `user_id`。
- **响应**：`data` 为文件对象，含 `file_name`, `sheet_arr`, `file_size`、从本地磁盘读取的 `content`，以及 **schema**（列结构列表），其余为表内元数据

---

### 2.3 更新文件 content

- **PATCH** `/api/files/{file_id}`
- **请求体**：`content` 必填；可选 `file_name`、`sheet_arr`。`file_size` 由服务端按 content 长度更新。

| 字段      | 类型   | 必填 | 说明 |
|-----------|--------|------|------|
| content   | string | 是   | 完整 Excel 数据 JSON，写入本地磁盘 |
| file_name | string | 否   | 更新文件名 |
| sheet_arr | string | 否   | 更新 sheet 数组 JSON |

- **说明**：整份覆盖写入本地磁盘，更新表内 `update_time`、`file_size` 及可选的 `file_name`、`sheet_arr`
- **响应**：`data` 为更新后的文件元数据对象

---

### 2.4 删除文件

- **DELETE** `/api/files/{file_id}`
- **说明**：删除数据库记录并删除本地磁盘上的 `{file_id}.json` 文件
- **响应**：`data` 为 `{ "ok": true }`

---

## 3. 数据洞察（insight）

基于**当前用户的文件**：根据 `file_id` 校验归属后，从**本地磁盘**（`storage/files/{file_id}.json`）读取文件 content（Excel 数据 JSON），再由**千问**生成关键指标与 SQL，**pandasql** 执行得到指标结果，**千问/ChatGPT** 生成 Markdown 经营报告，前端直接渲染 Markdown。

**环境变量**（必填）：

- `DASHSCOPE_API_KEY`：阿里云 DashScope（千问）API Key
- `OPENAI_API_KEY`：OpenAI（ChatGPT）API Key

### 3.1 经营数据洞察分析（异步 + 轮询）

- **POST** `/api/insight/analyze`
- **说明**：采用**异步执行 + 状态轮询**，接口立即返回，避免长时间阻塞导致 Nginx 504。后台完成分析后，再次调用（或轮询）可拿到完整结果。
- **请求体**

| 字段     | 类型   | 必填 | 说明 |
|----------|--------|------|------|
| file_id  | string | 是   | 文件 id（files 表主键） |
| （无）    | —      | —    | 当前用户从 JWT 解析，请求体仅 file_id |

- **响应**：`data` 始终包含 `status`，表示当前洞察状态。

| status   | 含义       | data 其他字段 |
|----------|------------|----------------|
| `doing`  | 正在洞察   | 无，前端可间隔几秒轮询同一接口 |
| `done`   | 洞察完成   | `metrics`、`analysis_markdown`（2 天内命中缓存也直接返回此结构） |

- **流程简述**：
  1. 首次或缓存失效：接口将 `files.analysis_status` 置为 `doing`，投递后台任务，**立即**返回 `data: { "status": "doing" }`。
  2. 前端轮询：同一请求体多次调用本接口；若返回 `status: "doing"` 则继续轮询；若返回 `status: "done"` 则使用 `metrics` 与 `analysis_markdown` 展示。
  3. 后台任务：从本地磁盘读取 content → 千问生成指标与 SQL → pandasql 执行 → 千问生成 Markdown 报告 → 写回 `files.analysis_markdown / analysis_metrics / analysis_time`，并将 `analysis_status` 置为 `done`。
  4. 缓存：`status === "done"` 且 `analysis_time` 在 2 天内时，直接返回缓存结果，不再重新分析。
- **错误**：`400` 缺少 file_id；`403` 文件不属于当前用户；`404` 文件不存在；`503` 未配置对应 API Key。分析过程中的异常会在后台写入错误信息，并将状态置为 `done`，前端轮询到 `done` 时可从 `metrics` / `analysis_markdown` 中看到错误提示。

```json
// 请求
{ "file_id": "file_abc123" }

// 响应 - 进行中（立即返回，供轮询）
{ "code": 0, "message": "success", "data": { "status": "doing" } }

// 响应 - 完成（以下为 data 内容）
{
  "status": "done",
  "metrics": [
    { "name": "总销售额", "value": "12345" },
    { "name": "渠道占比", "table": [["channel","金额"], ["堂食","8000"], ["外卖","4345"]] }
  ],
  "analysis_markdown": { "summary": "...", "key_findings": [...], "recommendations": [...] }
}
```

---

### 3.2 对文件数据自然语言问答（PandasAI）

基于 **PandasAI + LiteLLM**：对指定文件的 Excel 数据做自然语言问答，由 LLM 根据表格内容生成回答。

- **POST** `/api/insight/chat`
- **请求体**

| 字段     | 类型   | 必填 | 说明 |
|----------|--------|------|------|
| file_id  | string | 是   | 文件 id（files 表主键） |
| （无）    | —      | —    | 当前用户从 JWT 解析，请求体仅 file_id |
| question | string | 是   | 用户提问（自然语言，如「各区域平均销售额是多少？」） |

- **响应**：`data` 为 `{ "answer": "<模型根据该文件数据生成的回答文本>" }`。
- **说明**：服务端从本地磁盘读取该文件的 content，转为 DataFrame，再通过 PandasAI（默认使用 OpenAI 兼容模型，如 gpt-4o-mini）生成回答。需配置环境变量 `OPENAI_API_KEY`。
- **错误**：`400` 缺少 file_id/question 或文件 content 为空/无效；`403` 文件不属于当前用户；`404` 文件不存在；`502` LLM 调用失败；`503` 未配置 OPENAI_API_KEY。

```json
// 请求
{
  "file_id": "file_abc123",
  "question": "各区域平均销售额是多少？"
}

// 响应（data 内容）
{
  "answer": "根据数据，华东区域平均销售额为 12.5 万元，华北为 10.2 万元..."
}
```

---

## 4. 图表 Series（chart）

前端在「可视化」步骤中，用户选择横轴、纵轴及聚合方式后，请求该接口由后端用 **pandas + SQL** 计算并返回 ECharts 的 `categories` 与 `series`，用于渲染图表。

### 4.1 计算图表 Series

- **POST** `/api/chart/series`
- **请求体**

| 字段                 | 类型     | 必填 | 说明 |
|----------------------|----------|------|------|
| file_id              | string   | 是   | 当前数据文件 ID，与 `GET /api/files/{file_id}` 一致 |
| chart_type           | string   | 是   | 图表类型：`bar` \| `line` \| `pie`（前端用于区分展示形式） |
| x_axis_columns       | string[] | 是   | 横轴列名列表，多列时前端将多列值用 `-` 拼接成类别（如 `["大区","城市"]` → `"华北-北京"`） |
| y_axis_columns       | string[] | 是   | 纵轴列名列表（指标列），每个指标对应 series 中的一条 |
| y_axis_aggregation   | object   | 否   | 每个纵轴列对应的聚合方式，key 为列名，value 为 `sum` \| `max` \| `min` \| `avg`，未给出的列默认 `max` |
| （无）               | —        | —    | 当前用户从 JWT 解析，校验 file 归属 |

- **响应**：`data` 为 `{ "categories": string[], "series": [{ "name": string, "data": number[] }] }`。`categories` 与 ECharts `xAxis.data` 一一对应；`series[].data` 与 `categories` 等长，`data[i]` 表示该指标在 `categories[i]` 下的聚合值。
- **计算逻辑**：根据 `file_id` 读取文件 content（Excel JSON）→ 解析为 DataFrame → 按 `x_axis_columns` 拼接成类别并去重保序得到 `categories` → 对每个 `y_axis_columns` 按 `y_axis_aggregation` 用 SQL（pandasql）做 GROUP BY 聚合 → 按类别顺序对齐得到各 series 的 `data`。
- **错误**：`400` 缺少必填字段、content 为空、列名不存在或聚合失败；`403` 文件不属于当前用户；`404` 文件不存在。

```json
// 请求
{
  "file_id": "abc123",
  "chart_type": "bar",
  "x_axis_columns": ["地区"],
  "y_axis_columns": ["销售额", "利润"],
  "y_axis_aggregation": { "销售额": "sum", "利润": "sum" },
（无需传 user_id，请求头带 Bearer token）
}

// 响应（data 内容）
{
  "categories": ["华北", "华东", "华南"],
  "series": [
    { "name": "销售额", "data": [1200, 1800, 900] },
    { "name": "利润", "data": [200, 350, 150] }
  ]
}
```

---

## 5. 行为日志（event_log）

- **POST** `/api/event-log`  
  写入一条行为记录。

  - **请求体**：事件数组（直接传数组，或兼容 `{ "events": [...] }`）

  | 格式     | 说明 |
  |----------|------|
  | 直接数组 | `[{ "event_id": "file_select", "event_time": 1773538682504, "file_id": "file_xxx" }]` |
  | 对象     | `{ "events": [...] }`（兼容旧格式） |

  **单个事件结构示例：**

  ```json
  {
    "event_id": "file_select",
    "event_time": 1773538682504,
    "file_id": "file_7b82d241f49e447096de137a43120c85"
  }
  ```

  **推荐请求体示例（直接数组）：**

  ```json
  [
    {
      "event_id": "file_select",
      "event_time": 1773538682504,
      "file_id": "file_7b82d241f49e447096de137a43120c85"
    }
  ]
  ```

  - **响应**：`data` 为完整的 event_log 行数据（含自增 id、user_id、ip、events 原始 JSON 字符串）。

---

## 接口一览

| 方法   | 路径 | 说明 |
|--------|------|------|
| GET    | /api/auth/github   | GitHub 登录：302 重定向到 GitHub 授权页 |
| GET    | /api/auth/callback      | OAuth 回调：用 code 换 token 后 302 重定向到前端并带 token |
| POST   | /api/users/register | 注册用户 |
| GET    | /api/user/file-tree | 获取当前用户目录树（Bearer） |
| PUT    | /api/user/file-tree | 更新当前用户目录树（Bearer） |
| POST   | /api/data-sources | 添加数据源，返回 id（Bearer） |
| GET    | /api/data-sources/{id}/tables 或 /api/databases/{id}/tables | 根据数据源 id 返回该库下所有表（Bearer，校验归属） |
| GET    | /api/table/{data_source_id}/{table_id} | 获取数据源下表内容（content + schema，只读） |
| GET    | /api/table/{data_source_id}/{table_id}/schema | 获取表列类型 schema |
| POST   | /api/files | 创建文件（可带 content） |
| GET    | /api/files/{file_id} | 获取文件（含 content） |
| PATCH  | /api/files/{file_id} | 更新文件 content |
| DELETE | /api/files/{file_id} | 删除文件 |
| POST   | /api/insight/analyze | 数据洞察（异步+轮询）：触发/轮询分析，返回 status doing/done，done 时含 metrics + analysis_markdown |
| POST   | /api/insight/chat    | 对指定文件数据自然语言问答（PandasAI），请求体含 file_id、question，返回 answer（Bearer） |
| POST   | /api/chart/series    | 图表 Series：根据 file_id、横轴/纵轴列及聚合方式，用 pandas+SQL 计算并返回 categories + series |
