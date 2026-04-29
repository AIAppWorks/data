# 配置页与 Token 消耗页 接口文档

本文档描述「配置」页面和「Token 消耗」页面所需的后端接口。所有接口均需**登录态**：请求头携带 `Authorization: Bearer <token>`（token 为登录后前端保存的 JWT）。

统一约定：

- **Base URL**：与现有项目一致，如 `https://datedeepinsight.com/api` 或 `/api`。
- **响应格式**：若项目使用 `{ code, message, data }`，则成功时 `code === 0`，业务数据在 `data` 中；以下文档中的「响应体」均指 `data` 或 HTTP 200 时的 JSON 根对象。
- **错误**：未登录或 token 失效返回 401；业务错误建议返回 4xx 及 `message`。

---

## 一、配置页（/profile/config）

配置页提供**模型列表**的增删改查，用于维护用户自定义的模型配置（名称、厂商、模型名、base_url、Token 上限、单价等）。

### 1.1 获取模型列表

**请求**

```http
GET /api/user/models
Authorization: Bearer <token>
```

**响应**

返回当前用户的模型列表。以下两种格式均可，前端会兼容：

- 直接数组：`[{ id, name, remark, vendor, ... }, ...]`
- 带 list：`{ "list": [{ id, name, ... }, ...] }`

单条模型字段说明：

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | string | 是 | 唯一标识，后端生成 |
| name | string | 是 | 名称 |
| remark | string | 否 | 备注 |
| vendor | string | 否 | 厂商（如 OpenAI、Anthropic、阿里云 等） |
| model_name | string | 否 | 模型名（如 gpt-4o-mini） |
| base_url | string | 否 | API 基础地址 |
| token_limit | number | 否 | Token 上限 |
| price_per_1k | number | 否 | 每千 Token 单价 |
| added_by | string | 否 | 添加人 |
| created_at | string | 否 | 创建时间（ISO 8601） |

**示例**

```json
[
  {
    "id": "m_001",
    "name": "生产用 GPT4",
    "remark": "洞察与图表",
    "vendor": "OpenAI",
    "model_name": "gpt-4o-mini",
    "base_url": "https://api.openai.com/v1",
    "token_limit": 128000,
    "price_per_1k": 0.15,
    "added_by": "admin",
    "created_at": "2025-03-01T12:00:00Z"
  }
]
```

---

### 1.2 添加模型

**请求**

```http
POST /api/user/models
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "生产用 GPT4",
  "remark": "洞察与图表",
  "vendor": "OpenAI",
  "model_name": "gpt-4o-mini",
  "base_url": "https://api.openai.com/v1",
  "token_limit": 128000,
  "price_per_1k": 0.15,
  "added_by": "admin"
}
```

**请求体字段**：同上表，除 `id`、`created_at` 外均由前端传入，均为可选，但「名称」在前端必填。

**响应**

返回新创建的完整模型对象（包含后端生成的 `id`、`created_at` 等）。

---

### 1.3 更新模型

**请求**

```http
PUT /api/user/models/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "生产用 GPT4（更新）",
  "remark": "",
  "vendor": "OpenAI",
  "model_name": "gpt-4o",
  "base_url": "https://api.openai.com/v1",
  "token_limit": 128000,
  "price_per_1k": 0.3,
  "added_by": "admin"
}
```

**路径参数**

- `id`：模型唯一标识。

**请求体**：需要更新的字段（部分或全部），同上表（不含 `id`）。

**响应**

返回更新后的完整模型对象。

---

### 1.4 删除模型

**请求**

```http
DELETE /api/user/models/:id
Authorization: Bearer <token>
```

**路径参数**

- `id`：模型唯一标识。

**响应**

- 成功：HTTP 200，响应体可空或 `{ "ok": true }`。
- 前端不解析响应体，仅根据 HTTP 成功判断删除成功。

---

## 二、Token 消耗页（/profile/usage）

Token 消耗页分为两块：**总消耗情况**（汇总）和**消耗列表**（分页）。均使用同一接口，通过是否传分页参数区分用途。

**请求**

```http
GET /api/user/usage
GET /api/user/usage?page=1&page_size=10
Authorization: Bearer <token>
```

**查询参数**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| page | number | 否 | 页码，从 1 开始；不传或仅要汇总时只返回汇总 |
| page_size | number | 否 | 每页条数，前端固定传 10 |

- **不传 `page` / `page_size`**：用于「总消耗情况」区块，只返回汇总数据（或同时返回 list/total，前端会取 summary 或根级汇总字段）。
- **传 `page` + `page_size`**：用于「消耗列表」及翻页，返回分页列表 + 总条数；可选同时返回 `summary`，前端会用来更新总消耗。

---

### 2.1 总消耗情况（汇总）

**请求示例**

```http
GET /api/user/usage
Authorization: Bearer <token>
```

**响应**

以下两种均可，前端会兼容：

- 根级汇总：  
  `{ "total_requests": 100, "total_prompt_tokens": 50000, "total_completion_tokens": 20000, "total_tokens": 70000 }`
- 放在 summary 中：  
  `{ "summary": { "total_requests": 100, "total_prompt_tokens": 50000, "total_completion_tokens": 20000, "total_tokens": 70000 } }`

字段说明：

| 字段 | 类型 | 说明 |
|------|------|------|
| total_requests | number | 总请求数 |
| total_prompt_tokens | number | 总输入 Token 数 |
| total_completion_tokens | number | 总输出 Token 数 |
| total_tokens | number | 总 Token 数（可与上两者二选一或同时返回，前端若缺省则用 prompt + completion） |

---

### 2.2 消耗列表（分页）

**请求示例**

```http
GET /api/user/usage?page=1&page_size=10
Authorization: Bearer <token>
```

**响应**

```json
{
  "list": [
    {
      "user_id": "user_001",
      "file_id": "file_abc",
      "created_at": "2025-03-13T10:00:00Z",
      "question": "该表有多少行？",
      "answer": "共 1000 行。",
      "prompt_tokens": 120,
      "completion_tokens": 8,
      "total_tokens": 128,
      "model": "gpt-4o-mini"
    }
  ],
  "total": 100,
  "summary": { "total_requests": 100, "total_prompt_tokens": 50000, "total_completion_tokens": 20000, "total_tokens": 70000 }
}
```

**字段说明**

| 字段 | 类型 | 说明 |
|------|------|------|
| list | array | 当前页记录列表 |
| total | number | 总记录数，用于分页计算总页数 |
| summary | object | 可选，与 2.1 汇总结构一致；若返回则前端会用来更新总消耗区块 |

**list 单条记录字段**

| 字段 | 类型 | 说明 |
|------|------|------|
| user_id | string | 用户 ID |
| file_id | string | 文件 ID |
| created_at | string | 创建时间（建议 ISO 8601） |
| question | string | 用户问题/请求内容 |
| answer | string | 模型回复内容 |
| prompt_tokens | number | 输入 Token 数 |
| completion_tokens | number | 输出 Token 数 |
| total_tokens | number | 本条总 Token 数 |
| model | string | 模型名称或标识 |

---

## 三、鉴权（两页共用）

两页均依赖当前用户信息，头部等处会调用：

```http
GET /api/auth/me
Authorization: Bearer <token>
```

响应为当前用户信息（如 `id`、`name`、`login`、`avatar` 等），与现有登录回调约定一致即可。未登录或 token 无效时返回 401，前端会跳转登录页。

---

## 四、接口一览

| 页面 | 方法 | 路径 | 说明 |
|------|------|------|------|
| 配置 | GET | /api/user/models | 模型列表 |
| 配置 | POST | /api/user/models | 添加模型 |
| 配置 | PUT | /api/user/models/:id | 更新模型 |
| 配置 | DELETE | /api/user/models/:id | 删除模型 |
| Token 消耗 | GET | /api/user/usage | 总消耗（汇总） |
| Token 消耗 | GET | /api/user/usage?page=&page_size= | 消耗列表（分页） |
| 共用 | GET | /api/auth/me | 当前用户信息 |

以上接口均需在请求头中携带：`Authorization: Bearer <token>`。
