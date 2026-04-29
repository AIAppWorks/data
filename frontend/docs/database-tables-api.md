# 数据库表列表接口文档

本文档描述「文件树中展开数据库节点」时，前端请求后端获取该数据库下所有表的接口。所有接口均需**登录态**：请求头携带 `Authorization: Bearer <token>`。

统一约定：

- **Base URL**：与现有项目一致，如 `https://datedeepinsight.com/api` 或 `/api`。
- **响应格式**：若项目使用 `{ code, message, data }`，则成功时 `code === 0`，业务数据在 `data` 中；以下文档中的「响应体」均指 `data` 或 HTTP 200 时的 JSON 根对象。
- **错误**：未登录或 token 失效返回 401；连接数据库失败、无权限等建议返回 4xx 及 `message`。

---

## 一、获取数据库下的表列表

当用户在文件树中**展开**某个数据库节点时，前端会调用本接口，获取该数据库下的所有表，并渲染为该节点下的子节点（每个表一个叶子节点）。

### 1.1 请求

```http
GET /api/databases/:databaseId/tables
Authorization: Bearer <token>
```

**路径参数**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| databaseId | string | 是 | 数据库节点唯一标识（即文件树中该 database 节点的 `id`，如 `db-1731234567890`）。后端据此查找该用户下该数据库的连接信息（从 file_tree 或独立存储中解析），再连接数据库执行列举表的逻辑。 |

**说明**

- 前端在添加数据库时，会将数据库节点（含 `id`、`name`、`type: 'database'`、`dbType`、`connectionInfo` 等）通过现有的「文件树同步」接口持久化到后端（如 `file_tree` 或等效结构）。
- 后端在收到本请求时，应：
  1. 根据当前用户 + `databaseId` 找到对应的数据库连接信息（`connectionInfo`：host、port、dbname、user、password 等）；
  2. 使用该连接信息连接数据库（MySQL / PostgreSQL 等）；
  3. 执行列举表的操作（如 MySQL `SHOW TABLES`，PostgreSQL `information_schema.tables` 等）；
  4. 返回表名（及可选元数据）列表。

若该 `databaseId` 不存在或不属于当前用户，应返回 404 或 403。

---

### 1.2 响应

**成功时（HTTP 200）**

返回该数据库下的表列表。以下两种格式均可，前端会兼容：

- 直接数组：`[{ id, name, ... }, ...]` 或 `["table1", "table2", ...]`
- 带 list：`{ "list": [{ id, name, ... }, ...] }`

**推荐：直接数组，每项为表对象**

```json
[
  { "id": "t_users", "name": "users" },
  { "id": "t_orders", "name": "orders" },
  { "id": "t_products", "name": "products" }
]
```

**单条表项字段说明**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | string | 建议 | 表在本次会话或系统中的唯一标识，可用于后续「拉取表数据」等接口。若后端暂无 id，可与 `name` 一致或由前端用 `databaseId + name` 拼接。 |
| name | string | 是 | 表名（与数据库内实际表名一致），用于在文件树中展示。 |

可选扩展字段（后端若提供，前端可预留展示或用于后续接口）：

| 字段 | 类型 | 说明 |
|------|------|------|
| comment | string | 表注释/说明 |
| schema | string | 所属 schema（如 PostgreSQL 的 schema 名） |

**简单格式（仅表名）**

若后端仅返回表名字符串数组，前端也可兼容，例如：

```json
["users", "orders", "products"]
```

前端会将每项视为 `name`，并生成或使用 `id`（如 `table-<databaseId>-<name>`）。

---

### 1.3 错误响应

| HTTP 状态码 | 说明 |
|-------------|------|
| 401 | 未登录或 token 无效 |
| 403 | 无权限访问该数据库 |
| 404 | 未找到对应的 databaseId 或数据库配置 |
| 500 / 502 | 连接数据库失败、超时或执行列举表失败，建议在 body 中返回 `message` 描述原因（如 "连接超时"、"认证失败"） |

**错误 body 示例**

```json
{
  "code": 500,
  "message": "连接数据库失败: Access denied for user 'xxx'@'xxx'"
}
```

---

## 二、后端与 file_tree 的衔接说明

- 用户在前端「添加数据库」时，会在文件树中新增一个 `type: 'database'` 的节点，节点中保存 `connectionInfo`（host、port、dbname、user、password）及 `dbType`（mysql / postgresql 等）。
- 该树会通过现有「文件树同步」接口整体提交到后端（如 `PUT /api/user/file_tree` 或等效），后端需将每个 database 节点的 `id` 与 `connectionInfo` 等持久化（可存在 file_tree JSON 中，或拆表存储）。
- 当前端请求 `GET /api/databases/:databaseId/tables` 时，后端用 `databaseId` 查到这个 database 的 `connectionInfo` 和 `dbType`，再连接真实数据库并执行列举表，最后返回表列表。

---

## 三、接口一览

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/databases/:databaseId/tables | 获取指定数据库下的所有表（展开数据库时调用） |

以上接口均需在请求头中携带：`Authorization: Bearer <token>`。
