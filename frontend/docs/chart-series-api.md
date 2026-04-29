# 可视化图表 Series 接口说明

前端在「可视化」步骤中，用户选择横轴字段、纵轴字段及聚合方式后，会请求该接口由后端计算并返回 ECharts 的 `series` 数据，用于渲染图表。

---

## 接口概览

| 项目 | 说明 |
|------|------|
| **方法** | `POST` |
| **路径** | `/api/chart/series` |
| **Content-Type** | `application/json` |
| **请求头** | 与现有接口一致（如 `X-User-Id` 等，按项目约定） |

---

## 请求体 (Request Body)

```json
{
  "file_id": "string",
  "chart_type": "bar",
  "x_axis_columns": ["地区"],
  "y_axis_columns": ["销售额", "利润"],
  "y_axis_aggregation": {
    "销售额": "sum",
    "利润": "max"
  }
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `file_id` | string | 是 | 当前数据文件 ID，与 `GET /api/files/{file_id}` 一致，用于定位要计算的数据（文件 content 为 Excel 数据的 JSON）。 |
| `chart_type` | string | 是 | 图表类型：`"bar"` \| `"line"` \| `"pie"`。后端可按需做差异化计算，前端主要用其区分展示形式。 |
| `x_axis_columns` | string[] | 是 | 横轴列名列表（表头名称）。可能多列，前端会将多列值用 `-` 拼接成一个类别（如 `["大区","城市"]` → 类别为 `"华北-北京"`）。 |
| `y_axis_columns` | string[] | 是 | 纵轴列名列表（指标列），每个指标对应 series 中的一条。 |
| `y_axis_aggregation` | object | 否 | 每个纵轴列对应的聚合方式。key 为列名，value 为 `"sum"` \| `"max"` \| `"min"` \| `"avg"`。未给出的列建议默认 `"max"`。 |

**说明：**

- 横轴：按 `x_axis_columns` 分组，得到一组**类别**（去重并保持首次出现顺序）。
- 纵轴：对每个 `y_axis_columns` 中的列，在每组内按 `y_axis_aggregation` 做聚合，得到该指标在各类别下的数值。
- 数据来源：根据 `file_id` 取文件 content（Excel 数据的 JSON），解析出表头与数据行，按列名找到对应列再计算。

---

## 响应 (Response)

### 统一响应格式（与现有项目一致）

若项目使用 `{ code, message, data }` 格式：

- 成功：`code === 0`，`data` 为下述结构。
- 失败：`code !== 0`，`message` 为错误信息；前端会降级为本地计算。

### data 结构

```json
{
  "categories": ["华北", "华东", "华南"],
  "series": [
    {
      "name": "销售额",
      "data": [1200, 1800, 900]
    },
    {
      "name": "利润",
      "data": [200, 350, 150]
    }
  ]
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `categories` | string[] | 横轴类别，与前端 ECharts `xAxis.data` 一一对应，顺序需与分组后的顺序一致。 |
| `series` | array | 每个元素对应一个纵轴指标。 |
| `series[].name` | string | 指标名称（一般为列名），用于图例。 |
| `series[].data` | number[] | 与 `categories` 等长的数值数组，`data[i]` 表示该指标在 `categories[i]` 下的聚合值。 |

- `series[].data` 长度必须等于 `categories.length`。
- 不需要返回 `type`（如 `bar`/`line`/`pie`），前端会根据 `chart_type` 自行设置。

---

## 计算逻辑说明（与前端本地一致）

1. **解析数据**：从文件 content 中解析出表头（列名）和数据行。
2. **横轴类别**：按 `x_axis_columns` 在每行取对应列的值，多列用 `-` 拼接成字符串，作为该行的「类别」。
3. **去重保序**：按行顺序收集类别，去重后得到 `categories`（首次出现的顺序）。
4. **纵轴聚合**：对每个 `y_axis_columns` 中的列：
   - 按类别分组；
   - 每组内对该列数值按 `y_axis_aggregation[列名]` 做 sum/max/min/avg（非数字按 0 处理）；
   - 得到与 `categories` 一一对应的 `data` 数组。
5. **输出**：`categories` + `series: [{ name, data }]`。

---

## 示例

**请求：**

```http
POST /api/chart/series
Content-Type: application/json

{
  "file_id": "abc123",
  "chart_type": "bar",
  "x_axis_columns": ["地区"],
  "y_axis_columns": ["销售额", "利润"],
  "y_axis_aggregation": {
    "销售额": "sum",
    "利润": "sum"
  }
}
```

**响应（data）：**

```json
{
  "categories": ["华北", "华东", "华南"],
  "series": [
    { "name": "销售额", "data": [1200, 1800, 900] },
    { "name": "利润", "data": [200, 350, 150] }
  ]
}
```

前端会用 `categories` 作为横轴，用 `series` 作为 ECharts 的 `option.series`（并自动加上 type、barMaxWidth、stack 等样式）。若接口报错或未实现，前端会回退为当前文件的本地计算，保证图表仍可展示。
