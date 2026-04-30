/**
 * 目录树与后端 API 的转换及文件内容的加载/保存
 * 文件表仅含 content（JSON 字符串），不再使用 sheets/cells 表
 */
import * as api from './api';

const EMPTY_SHEET = [{ name: 'Sheet1', id: '0', celldata: [], status: 1 }];

let folderIdCounter = 0;
function nextFolderId() {
  return `folder-${Date.now()}-${++folderIdCounter}`;
}

/**
 * 后端 file_tree 转为前端 treeData（为文件夹生成 id，文件 id = file_id，content 待加载）
 * 支持 type: file | folder | database | table
 */
export function apiTreeToFrontend(nodes) {
  if (!nodes) return [];
  if (typeof nodes === 'string') {
    try {
      nodes = JSON.parse(nodes);
    } catch (_) {
      return [];
    }
  }
  if (!Array.isArray(nodes)) return [];
  return nodes.map((node) => {
    if (node.type === 'file') {
      return {
        id: node.file_id,
        name: node.name || '未命名',
        type: 'file',
        content: undefined,
      };
    }
    if (node.type === 'table') {
      return {
        id: node.id || `table-${Date.now()}`,
        name: node.name || '未命名表',
        type: 'table',
      };
    }
    if (node.type === 'database') {
      return {
        id: node.id || nextFolderId(),
        name: node.name ?? '未命名数据库',
        type: 'database',
        dbType: node.db_type || node.dbType || 'mysql',
        connectionInfo: node.connection_info || node.connectionInfo || null,
        dataSourceId: node.data_source_id ?? node.dataSourceId ?? null,
        isOpen: true,
        children: apiTreeToFrontend(node.children || []),
      };
    }
    return {
      id: node.id || nextFolderId(),
      name: node.name ?? '',
      type: 'folder',
      isOpen: true,
      children: apiTreeToFrontend(node.children || []),
    };
  });
}

/**
 * 前端 treeData 转为后端 file_tree（去掉文件夹 id 和文件的 content）
 */
export function frontendTreeToApi(nodes) {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((node) => {
    if (node.type === 'file') {
      return {
        file_id: node.id,
        name: node.name || '未命名',
        type: 'file',
      };
    }
    if (node.type === 'table') {
      return {
        id: node.id,
        name: node.name || '未命名表',
        type: 'table',
      };
    }
    if (node.type === 'database') {
      return {
        id: node.id,
        name: node.name ?? '未命名数据库',
        type: 'database',
        db_type: node.dbType || 'mysql',
        data_source_id: node.dataSourceId ?? node.data_source_id ?? null,
        connection_info: node.connectionInfo || null,
        children: frontendTreeToApi(node.children || []),
      };
    }
    return {
      name: node.name ?? '',
      type: 'folder',
      children: frontendTreeToApi(node.children || []),
    };
  });
}

/**
 * 后端简易格式：{ sheets: [ { name, cellData: 2D 数组，每格 { v } } ] }
 * 将 sheet 的 cellData/data（二维数组）转为 FortuneSheet 所需的 celldata（扁平 { r, c, v }）
 */
function cellData2DToCelldata(cellData) {
  if (!Array.isArray(cellData) || cellData.length === 0) return [];
  const celldata = [];
  for (let r = 0; r < cellData.length; r++) {
    const row = cellData[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length; c++) {
      const raw = row[c];
      if (raw == null) continue;
      const v = raw && typeof raw === 'object' && 'v' in raw ? raw : { v: raw, m: String(raw), ct: { fa: 'General', t: typeof raw === 'number' ? 'n' : 's' } };
      celldata.push({ r, c, v });
    }
  }
  return celldata;
}

/**
 * 加载：将后端 content 转为 <Workbook data={data}> 可用的格式
 * - 支持简易格式 { sheets: [ { name, cellData: [[{v}...], ...] } ] }（cellData 驼峰）
 * - 输出统一为 [ { name, id, celldata, status: 1 } ]，保证不报错
 */
function normalizeContentFromBackend(content) {
  if (content == null) return EMPTY_SHEET;
  let parsed = content;
  if (typeof content === 'string') {
    try {
      parsed = JSON.parse(content);
    } catch (_) {
      return EMPTY_SHEET;
    }
  }
  let sheets = parsed;
  if (!Array.isArray(parsed)) {
    if (Array.isArray(parsed?.sheets)) sheets = parsed.sheets;
    else if (Array.isArray(parsed?.data)) sheets = parsed.data;
    else return EMPTY_SHEET;
  }
  if (!Array.isArray(sheets) || sheets.length === 0) return EMPTY_SHEET;
  return sheets.map((s, index) => {
    const name = s?.name ?? `Sheet${index + 1}`;
    const id = s?.id ?? String(index);
    let celldata = [];
    if (Array.isArray(s?.cellData)) {
      celldata = cellData2DToCelldata(s.cellData);
    } else if (Array.isArray(s?.celldata) && s.celldata.length > 0) {
      celldata = s.celldata;
    } else if (Array.isArray(s?.data)) {
      celldata = cellData2DToCelldata(s.data);
    }
    return { name, id, celldata, status: 1 };
  });
}

/**
 * 从树中查找节点所属的数据库的 data_source_id（仅当节点为数据库下的表时有效）
 * @returns {number|null} 数据源 id，非表或未在数据库下则返回 null
 */
export function getDataSourceIdForNode(nodes, nodeId) {
  if (!nodeId || !Array.isArray(nodes)) return null;
  const idStr = String(nodeId);
  function walk(list, parentDatabase) {
    for (const node of list) {
      if (String(node.id) === idStr) {
        return node.type === 'table' && parentDatabase != null
          ? (parentDatabase.dataSourceId ?? parentDatabase.data_source_id ?? null)
          : null;
      }
      if (node.children?.length) {
        const nextParent = node.type === 'database' ? node : parentDatabase;
        const found = walk(node.children, nextParent);
        if (found != null) return found;
      }
    }
    return null;
  }
  return walk(nodes, null);
}

/**
 * 加载文件/表内容：GET /api/files/{file_id}，可选传 data_source_id（表时必传）
 * 返回：{ content, schema }
 */
export async function loadFileContent(fileId, options = {}) {
  const file = await api.getFile(fileId, options);
  const content = normalizeContentFromBackend(file?.content);
  let schema = file?.schema ?? null;
  if (!Array.isArray(schema) || schema.length === 0) {
    schema = await api.getFileSchema(fileId, options).catch(() => null);
  }
  return { content, schema: Array.isArray(schema) && schema.length > 0 ? schema : null };
}

/**
 * 判断单元格是否视为 null（用于剔除整行全 null）
 */
function isCellValueNull(cell) {
  if (cell == null) return true;
  if (typeof cell === 'object' && cell !== null && 'v' in cell) return cell.v == null;
  return false;
}

/**
 * 剔除每个 sheet 中整行全是 null 的行（不修改原数组，返回新结构）
 */
export function stripAllNullRowsFromContent(content) {
  if (!Array.isArray(content)) return content;
  return content.map((sheet) => {
    if (Array.isArray(sheet.data)) {
      const newData = sheet.data.filter((row) => !row.every((cell) => isCellValueNull(cell)));
      return { ...sheet, data: newData };
    }
    if (Array.isArray(sheet.celldata) && sheet.celldata.length > 0) {
      const byRow = new Map();
      for (const cell of sheet.celldata) {
        const r = cell.r;
        if (!byRow.has(r)) byRow.set(r, []);
        byRow.get(r).push(cell);
      }
      const allNullRows = new Set();
      for (const [r, cells] of byRow) {
        if (cells.every((c) => isCellValueNull(c.v))) allNullRows.add(r);
      }
      const newCelldata = sheet.celldata.filter((c) => !allNullRows.has(c.r));
      return { ...sheet, celldata: newCelldata };
    }
    return sheet;
  });
}

/**
 * 剔除每个 sheet 中整列 cell.v 全为 null 的列（不修改原数组，返回新结构；列索引会重排为 0,1,2...）
 */
export function stripAllNullColumnsFromContent(content) {
  if (!Array.isArray(content)) return content;
  return content.map((sheet) => {
    if (Array.isArray(sheet.data)) {
      const rows = sheet.data;
      const maxCol = Math.max(0, ...rows.map((row) => (Array.isArray(row) ? row.length : 0)));
      const allNullCols = new Set();
      for (let c = 0; c < maxCol; c++) {
        if (rows.every((row) => isCellValueNull(Array.isArray(row) ? row[c] : null))) allNullCols.add(c);
      }
      const keptCols = [...Array(maxCol).keys()].filter((c) => !allNullCols.has(c));
      const newData = rows.map((row) => keptCols.map((c) => (Array.isArray(row) ? row[c] : null) ?? null));
      return { ...sheet, data: newData };
    }
    if (Array.isArray(sheet.celldata) && sheet.celldata.length > 0) {
      const byCol = new Map();
      for (const cell of sheet.celldata) {
        const c = cell.c;
        if (!byCol.has(c)) byCol.set(c, []);
        byCol.get(c).push(cell);
      }
      const allNullCols = new Set();
      for (const [c, cells] of byCol) {
        if (cells.every((cell) => isCellValueNull(cell.v))) allNullCols.add(c);
      }
      const keptCols = [...new Set(sheet.celldata.map((cell) => cell.c))].filter((c) => !allNullCols.has(c)).sort((a, b) => a - b);
      const newCelldata = sheet.celldata
        .filter((cell) => !allNullCols.has(cell.c))
        .map((cell) => ({ ...cell, c: keptCols.indexOf(cell.c) }));
      return { ...sheet, celldata: newCelldata };
    }
    return sheet;
  });
}

/**
 * 将 FortuneSheet 的 content 转为后端简易格式，便于 SQLite 存储
 * 输出：{ sheets: [ { name, cellData: [[{v}...], ...] } ] }
 */
function contentToSimpleFormat(content) {
  if (!Array.isArray(content) || content.length === 0) return { sheets: [] };
  const sheets = content.map((sheet) => {
    const name = sheet?.name ?? 'Sheet1';
    let cellData = [];
    if (Array.isArray(sheet?.data)) {
      cellData = sheet.data.map((row) =>
        Array.isArray(row) ? row.map((cell) => (cell != null && typeof cell === 'object' && 'v' in cell ? cell : { v: cell })) : []
      );
    } else if (Array.isArray(sheet?.celldata) && sheet.celldata.length > 0) {
      const byRow = new Map();
      for (const cell of sheet.celldata) {
        const r = cell.r;
        if (!byRow.has(r)) byRow.set(r, []);
        byRow.get(r).push({ c: cell.c, v: cell.v });
      }
      const sortedRows = Array.from(byRow.keys()).sort((a, b) => a - b);
      cellData = sortedRows.map((r) => {
        const rowCells = byRow.get(r);
        const maxC = Math.max(...rowCells.map((x) => x.c), -1) + 1;
        return Array.from({ length: maxC }, (_, c) => {
          const item = rowCells.find((x) => x.c === c);
          const v = item ? item.v : null;
          return v != null && typeof v === 'object' && 'v' in v ? v : { v };
        });
      });
    }
    return { name, cellData };
  });
  return { sheets };
}

/**
 * 保存文件内容：剔除全 null 行与列 → PATCH /api/files/{file_id}（表不支持保存，调用前需确保为文件）
 */
export async function saveFileContent(fileId, content) {
  if (!fileId || content == null) return;
  const ok = await api.requireAuth();
  if (!ok) return;
  const noNullRows = stripAllNullRowsFromContent(content);
  const strippedSheets = stripAllNullColumnsFromContent(noNullRows);
  const payload = contentToSimpleFormat(strippedSheets);
  const jsonString = JSON.stringify(payload);
  await api.updateFileContent(fileId, jsonString);
}

/**
 * 初始化：拉取当前用户目录树并转为前端 treeData（鉴权由 token 解析，无 token 时后端返回 401）
 */
export async function initUserAndTree() {
  const rawTree = await api.getFileTree();
  const tree = apiTreeToFrontend(rawTree);
  return tree;
}

/**
 * 将当前前端树同步到后端 PUT /api/user/file-tree
 */
export async function syncTreeToBackend(treeData) {
  const ok = await api.requireAuth();
  if (!ok) return;
  const apiTree = frontendTreeToApi(treeData);
  await api.updateFileTree(apiTree);
}

/**
 * 创建新文件（后端）POST /api/files
 * @param {string} name - 文件名（仅用于树展示，后端不存）
 * @param {Array} [content] - 可选，FortuneSheet 格式内容；不传则创建空文件
 */
export async function createFileOnBackend(name, content) {
  const ok = await api.requireAuth();
  if (!ok) return null;
  let jsonContent = '{}';
  if (content && Array.isArray(content) && content.length > 0) {
    const payload = contentToSimpleFormat(content);
    jsonContent = JSON.stringify(payload);
  }
  const file = await api.createFile(jsonContent);
  return file.id;
}

/**
 * 删除文件（后端）
 */
export async function deleteFileOnBackend(fileId) {
  const ok = await api.requireAuth();
  if (!ok) return;
  await api.deleteFile(fileId);
}

/**
 * 重命名：后端文件表无 name 字段，名称仅存于 file_tree；由调用方在树中改名后通过 syncTreeToBackend 持久化
 */
export async function renameFileOnBackend(fileId, name) {
  console.log("fileId: " + fileId);
  console.log("name: " + name);
  await Promise.resolve();
}