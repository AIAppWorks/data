# 数据源与文件树接口文档

本文档描述「添加数据源」与「保存文件树」的接口约定，供后端实现。前端流程：用户在弹窗中填写数据源信息并保存 → 先调用「添加数据源」接口，将连接信息入库并拿到 `id` → 将该 `id` 作为 `data_source_id` 写入文件树中的 database 节点 → 再通过「更新文件树」接口整体保存文件树。

---

## 一、数据源表结构（后端已有）

```sql
CREATE TABLE data_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    config TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

- `type`：数据源类型，如 `mysql`、`postgresql`。
- `config`：连接配置的 **JSON 字符串**，建议结构见下文请求体示例。

---

## 二、添加数据源

用户在前端弹窗中填写完连接信息（名称、host、port、dbname、user、password、数据库类型等）并点击保存后，前端**先**调用本接口，将数据源写入 `data_sources` 表，并拿到自增 `id`，再在文件树中创建/更新对应 database 节点时使用该 `id` 作为 `data_source_id`。

### 2.1 请求

```http
POST /api/data-sources
Content-Type: application/json
X-User-Id: <当前用户ID>
```

**请求体**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| type | string | 是 | 数据源类型，如 `mysql`、`postgresql`。 |
| config | string | 是 | 连接配置的 **JSON 字符串**。建议内容至少包含：`host`、`port`、`dbname`、`user`、`password`；可选包含前端展示用 `name`（连接名称）。 |

**请求体示例**

```json
{
  "type": "mysql",
  "config": "{\"name\":\"本地MySQL\",\"host\":\"127.0.0.1\",\"port\":3306,\"dbname\":\"mydb\",\"user\":\"root\",\"password\":\"xxx\"}"
}
```

即 `config` 为**字符串**，其内容为 JSON，例如：

```json
{
  "name": "本地MySQL",
  "host": "127.0.0.1",
  "port": 3306,
  "dbname": "mydb",
  "user": "root",
  "password": "xxx"
}
```

后端可将 `config` 原样写入 `data_sources.config` 字段。

### 2.2 响应

**成功时（HTTP 200）**

返回新插入记录的**主键 id**，供前端写入文件树中 database 节点的 `data_source_id`。以下两种格式均可，前端会兼容：

- 直接返回 id：`{ "id": 1 }` 或 `{ "data_source_id": 1 }`
- 若项目统一使用 `{ code, message, data }`，则 `data` 中应包含 `id`，例如：`{ "code": 0, "data": { "id": 1 } }`

**示例**

```json
{ "id": 1 }
```

前端会使用该 `id` 作为该数据源在文件树节点中的 `data_source_id`，并在「更新文件树」时一并提交。

### 2.3 错误

- 参数缺失或 `config` 非合法 JSON：建议返回 400 及 `message`。
- 未授权：401。
- 服务器错误：500，并在 body 中提供 `message`。

---

## 三、更新文件树（现有接口的扩展约定）

前端已有「更新文件树」接口（例如 `PUT /api/users/:user_id/file-tree`），请求体为 `{ "file_tree": <树结构数组> }`。现约定：**当树节点类型为数据库（database）时，必须包含 `data_source_id` 字段**，其值为「添加数据源」接口返回的 `id`。

### 3.1 请求（与现有保持一致）

```http
PUT /api/users/:user_id/file-tree
Content-Type: application/json
X-User-Id: <当前用户ID>
```

**请求体**

```json
{
  "file_tree": [
    {
      "name": "我的文件夹",
      "type": "folder",
      "children": [
        {
          "id": "db-1731234567890",
          "name": "本地MySQL",
          "type": "database",
          "db_type": "mysql",
          "data_source_id": 1,
          "connection_info": { "host": "127.0.0.1", "port": 3306, "dbname": "mydb", "user": "root", "password": "xxx" },
          "children": []
        }
      ]
    }
  ]
}
```

### 3.2 database 节点字段约定

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | string | 是 | 前端生成的节点唯一标识（如 `db-1731234567890`），用于树结构、展开表列表等。 |
| name | string | 是 | 展示名称（连接名称）。 |
| type | string | 是 | 固定为 `database`。 |
| db_type | string | 是 | 数据库类型，如 `mysql`、`postgresql`。 |
| **data_source_id** | number | **是** | **「添加数据源」接口返回的 id**，对应 `data_sources.id`。保存文件树时必传。 |
| connection_info | object | 可选 | 连接信息（host、port、dbname、user、password），可用于兼容或展示；若后端以 `data_sources.config` 为准，可仅保留 `data_source_id`。 |
| children | array | 是 | 子节点（表列表等），可为空数组。 |

后端保存文件树时，应至少持久化 database 节点的 `data_source_id`，以便后续按数据源 id 查询或关联。

---

## 四、获取数据源下的表列表

当用户在文件树中**点击/展开** `db_type = mysql` 的数据库节点时，前端会先根据该节点的 `data_source_id` 调用本接口，获取该数据源（库）下的所有表名，并渲染为该节点下的子节点（每个表一个子节点，`type: 'table'`）。

### 4.1 请求

```http
GET /api/data-sources/:dataSourceId/tables
X-User-Id: <当前用户ID>
```

**路径参数**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| dataSourceId | number / string | 是 | 数据源主键 id，即 `data_sources.id`（也是文件树中 database 节点的 `data_source_id`）。后端根据此 id 查 `data_sources` 表得到 `type`、`config`，再连接对应数据库执行列举表的逻辑。 |

**说明**

- 后端根据当前用户与 `dataSourceId` 查到 `data_sources` 表中该条记录的 `type`、`config`，用 config 中的连接信息连接 MySQL（或 PostgreSQL 等），执行列举表（如 MySQL `SHOW TABLES`），返回表名列表。
- 若 `dataSourceId` 不存在或不属于当前用户，应返回 404 或 403。

### 4.2 响应

**成功时（HTTP 200）**

返回该数据源对应库下的表列表。以下两种格式均可，前端会兼容：

- **推荐**：对象数组，每项含 `id`、`name`  
  `[{ "id": "t_users", "name": "users" }, { "id": "t_orders", "name": "orders" }]`
- 仅表名字符串数组：`["users", "orders"]`（前端会为每项生成 `id`）

**字段说明**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | string | 建议 | 表在本次会话中的唯一标识，用于文件树子节点 id。可与 `name` 一致或由后端生成。 |
| name | string | 是 | 表名（与数据库内实际表名一致），用于在文件树中展示。 |

### 4.3 错误

- 401：未授权。
- 403 / 404：无权限或未找到该 dataSourceId。
- 500：连接数据库失败、执行列举表失败等，建议 body 中返回 `message`。

---

## 五、数据源下的表内容与 schema（全部用路径参数）

当用户点击数据库下的某个表时，前端需要拉取该表的数据（用于表格编辑）及列类型（schema）。为保持 REST 风格、避免查询参数，**表相关接口统一使用路径**：`/api/table/:data_source_id/:table_id`，两个参数均在路径中。

### 5.1 获取表内容

```http
GET /api/table/:data_source_id/:table_id
Authorization: Bearer <token>
```

**路径参数**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| data_source_id | number | 是 | 数据源主键 id（`data_sources.id`）。 |
| table_id | string | 是 | 表唯一标识（如 `t_GC_Commodity`），来自「获取表列表」接口返回的 `id` 或表名。 |

**响应**

与 `GET /api/files/:file_id` 类似，返回包含 `content`（JSON 字符串）的对象；`content` 为表格数据的 FortuneSheet/Excel 格式，供前端渲染。可选返回 `schema`（列类型）以省去一次 schema 请求。

**错误**：401 / 403 / 404 / 500。

---

### 5.2 获取表 schema（列类型）

```http
GET /api/table/:data_source_id/:table_id/schema
Authorization: Bearer <token>
```

**路径参数**：同上。

**响应**：`{ "schema": [ { "name": "列名", "type": "number"|"category"|"percent"|"amount"|"id"|"rank"|"datetime" } ] }` 或 `null`。

**错误**：401 / 403 / 404 / 500。

---

### 5.3 说明

- 表数据**仅支持获取，不支持更新**（不可保存编辑）。
- 普通文件（Excel 上传）仍走 `GET/PATCH /api/files/:file_id`，支持读写。
- 数据库下的表走 `/api/table/:data_source_id/:table_id`，只读。

---

## 六、前端流程小结

1. 用户在「添加数据库」弹窗中填写信息并点击保存。
2. 前端调用 **POST /api/data-sources**，请求体为 `{ type, config }`（config 为连接信息的 JSON 字符串），获得响应中的 **id**。
3. 前端在文件树中新增/更新一个 type 为 `database` 的节点，设置 **data_source_id = 上述 id**，并触发文件树同步。
4. 前端调用 **PUT /api/user/file-tree**，在 `file_tree` 中该 database 节点上带上 **data_source_id**，完成保存。
5. 当用户点击/展开 **db_type = mysql** 的数据库节点时，前端调用 **GET /api/data-sources/:dataSourceId/tables**，将返回的表作为子节点展示。
6. 当用户点击某个表时，前端调用 **GET /api/table/:data_source_id/:table_id** 获取表内容及 schema。表数据只读，不支持保存。

---

## 七、接口一览

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/data-sources | 添加数据源，写入 `data_sources` 表，返回 `id`。 |
| GET | /api/data-sources/:dataSourceId/tables | 获取该数据源对应库下的表列表。 |
| GET | /api/table/:data_source_id/:table_id | 获取表内容（只读，不支持更新）。 |
| GET | /api/table/:data_source_id/:table_id/schema | 获取表 schema（列类型）。 |
| PUT | /api/user/file-tree | 更新文件树；database 节点必须包含 `data_source_id`。 |

以上接口需鉴权：请求头 `Authorization: Bearer <token>`。
