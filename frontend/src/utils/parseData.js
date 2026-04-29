/**
 * 解析 CSV / TSV 原始字符串为表格结构数据
 *
 * 输入：
 *   raw: 原始文本（例如从 textarea 里粘贴的 CSV 数据）
 // raw = `
 // 年份,销售额,地区
 // 2021,100,上海
 // 2022,150,北京
 // 2023,200,广州
 // `;
 * 输出：
 *   {
 *     headers: 表头数组  headers = ["年份", "销售额", "地区"]
 *     rows: 数据行数组
 *     rows = [
                ["2021", "100", "上海"],
                ["2022", "150", "北京"],
                ["2023", "200", "广州"]
              ]
 *     columns: 每列的元信息（列名 + 类型）
 *     columns = [
                  {
                    name: "年份",
                    index: 0,
                    type: "number"
                  },
                  {
                    name: "销售额",
                    index: 1,
                    type: "number"
                  },
                  {
                    name: "地区",
                    index: 2,
                    type: "text"
                  }
                ]
 *   }
 */

export function parseData(raw) {
  if (!raw?.trim()) {
    return { headers: [], rows: [], parsedColumns: [] };
  }

  const lines = raw
      .trim()
      .split(/\r?\n/)
      .filter(Boolean);

  if (lines.length === 0) {
    return { headers: [], rows: [], parsedColumns: [] };
  }

  const delimiter = lines[0].includes('\t') ? '\t' : ',';

  const headers = parseLine(lines[0], delimiter);

  const rows = lines
      .slice(1)
      .map(line => parseLine(line, delimiter))
      .map(r => Array.isArray(r) ? r : []);

  // ⚠️ 改名：parsedColumns
  const parsedColumns = headers.map((name, i) => ({
    id: `${name}-${i}`, // ✅ 加唯一 id，避免 React key 问题
    name,
    index: i,
    type: inferColumnType(rows.map((r) => r[i])), // 改名
  }));
  console.log("typeof rows:", typeof rows, Array.isArray(rows))
  return { headers, rows, parsedColumns };
}

/**
 * 解析一行数据
 *
 * 支持：
 *   - 普通 CSV
 *   - 带双引号包裹的字段
 */
function parseLine(line, delimiter) {

  const result = [];     // 用于存放拆分后的字段
  let current = '';      // 当前正在拼接的字段
  let inQuotes = false;  // 是否处于双引号内部

  for (let i = 0; i < line.length; i++) {
    const c = line[i];

    // 如果遇到双引号
    if (c === '"') {

      // 切换“是否在引号内部”的状态
      inQuotes = !inQuotes;

    } else if (inQuotes) {

      // 如果在引号内部，所有字符都当普通文本处理
      current += c;

    } else if (c === delimiter) {

      // 如果不在引号内，并且遇到分隔符
      // 说明一个字段结束
      result.push(current.trim());
      current = '';

    } else {

      // 普通字符直接拼接
      current += c;
    }
  }

  // 最后一个字段别忘了 push
  result.push(current.trim());

  return result;
}

/**
 * 推断列的数据类型
 *
 * 返回值：
 *   - number
 *   - date
 *   - text
 */
function inferColumnType(values) {

  // 过滤掉空值
  const valid = values.filter(
      (v) => v != null && String(v).trim() !== ''
  );

  // 如果全是空，默认 text
  if (valid.length === 0) return 'text';

  // 统计数值型数量
  const numCount = valid.filter(
      (v) => !Number.isNaN(Number(v)) && v.trim() !== ''
  ).length;

  // 统计日期型数量
  // 支持：
  //  - 2024
  //  - 2024-01
  //  - 2024-01-01
  //  - 2024 Q1
  //  - 2024 H1
  const dateCount = valid.filter(
      (v) =>
          /^\d{4}(-\d{2})?(-\d{2})?$|^\d{4}\s*(H|Q)\d/.test(v)
  ).length;

  // 如果 90% 以上是数字 → number
  if (numCount / valid.length >= 0.9) return 'number';

  // 如果 50% 以上像日期 → date
  if (dateCount / valid.length >= 0.5) return 'date';

  // 否则默认 text
  return 'text';
}