/**
 * 后端 API 对接
 * - 鉴权：全部使用 GitHub 登录后的 Bearer token，不再传 X-User-Id / user_id
 * - 文件表 files、file-tree、data-sources 等均按 token 解析出的当前用户隔离
 */
import { env } from '../config/env';

const BASE = (env.apiBaseUrl || 'http://localhost:8090').replace(/\/$/, '');
const API = `${BASE}/api`;

const TOKEN_KEY = 'token';
const LOGIN_PATH = '/login';

/** 获取当前登录 token（GitHub OAuth 等写入 localStorage） */
export function getToken() {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) : null;
  } catch (_) {
    return null;
  }
}

/** 是否为游客 token */
export function isGuest() {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem('is_guest') === '1' : false;
  } catch (_) {
    return false;
  }
}

/** 是否已登录（有 token 且非游客） */
export function isLoggedIn() {
  return !!getToken() && !isGuest();
}

/** 需要登录时弹出登录模态框，返回 Promise<boolean> */
export async function requireAuth() {
  if (isLoggedIn()) return true;
  const { openLoginModal } = await import('../hooks/useAuth');
  return openLoginModal();
}

/** 401 时清除 token 并跳转登录页（避免在登录页自身请求 401 时循环跳转） */
function redirectToLoginIfNeeded() {
  try {
    if (typeof window === 'undefined') return;
    const pathname = window.location.pathname || '';
    if (pathname.startsWith(LOGIN_PATH)) return;
    window.localStorage.removeItem(TOKEN_KEY);
    window.location.href = LOGIN_PATH;
  } catch (_) {}
}

/**
 * 通用 API 请求：请求头带 Authorization: Bearer <token>，不再传 X-User-Id / user_id
 * 收到 401 时跳转登录页
 */
async function request(method, path, body = undefined) {
  const url = path.startsWith('http') ? path : `${API}/${path.replace(/^\//, '')}`;
  const headers = {
    'Content-Type': 'application/json',
  };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const options = { method, headers };
  if (body !== undefined && body !== null) {
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(url, options);
  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      parsed = null;
    }
  }
  // 401 未授权：跳转登录页
  if (res.status === 401) {
    redirectToLoginIfNeeded();
    const err = new Error(parsed?.message || '请先登录');
    err.status = 401;
    err.response = text;
    throw err;
  }
  // 统一格式：{ code: 0 表示成功, message, data 为真实数据 }
  if (parsed && typeof parsed.code === 'number') {
    if (parsed.code !== 0) {
      const err = new Error(parsed.message || text || res.statusText);
      err.status = res.status;
      err.response = text;
      err.code = parsed.code;
      throw err;
    }
    return parsed.data !== undefined ? parsed.data : null;
  }
  // 兼容旧接口：HTTP 非 2xx 或非标准 JSON
  if (!res.ok) {
    const err = new Error(parsed?.message || parsed?.error || text || res.statusText);
    err.status = res.status;
    err.response = text;
    throw err;
  }
  if (!parsed) return text || null;
  return parsed;
}

/** 带 Authorization Bearer token 的请求（个人中心等需登录接口）；401 时跳转登录页 */
async function requestWithAuth(method, path, body = undefined) {
  const token = getToken();
  if (!token) return null;
  const url = path.startsWith('http') ? path : `${API}/${path.replace(/^\//, '')}`;
  const options = { method, headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } };
  if (body !== undefined && body !== null) options.body = typeof body === 'string' ? body : JSON.stringify(body);
  const res = await fetch(url, options);
  const text = await res.text();
  let parsed = null;
  if (text) try { parsed = JSON.parse(text); } catch (_) {}
  if (res.status === 401) {
    redirectToLoginIfNeeded();
    throw new Error(parsed?.message || '请先登录');
  }
  if (!res.ok) throw new Error(parsed?.message || text || res.statusText);
  if (parsed && typeof parsed.code === 'number') {
    if (parsed.code !== 0) throw new Error(parsed.message || 'request failed');
    return parsed.data !== undefined ? parsed.data : null;
  }
  return parsed ?? null;
}

// ---------- 0. 鉴权（GitHub 登录后获取用户信息） ----------

export async function getCurrentUserInfo() {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;
  if (!token) return null;

  const url = `${API}/auth/me`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      parsed = null;
    }
  }

  if (!res.ok) {
    // token 失效等情况，前端只做降级处理
    return null;
  }

  // 如果后端也是 { code, data } 格式，兼容一下
  if (parsed && typeof parsed.code === 'number') {
    if (parsed.code !== 0) return null;
    return parsed.data ?? null;
  }

  return parsed;
}

/** 获取当前用户 Token 使用记录（需登录）GET /api/user/usage */
export async function getTokenUsage(params = {}) {
  const q = new URLSearchParams(params).toString();
  return requestWithAuth('GET', `user/usage${q ? `?${q}` : ''}`);
}

/** 获取当前用户模型配置 GET /api/user/model-config */
export async function getModelConfig() {
  try {
    return await requestWithAuth('GET', 'user/model-config');
  } catch {
    return null;
  }
}

/** 更新当前用户模型配置 POST /api/user/model-config */
export async function updateModelConfig(payload) {
  return requestWithAuth('POST', 'user/model-config', payload);
}

/** 获取用户模型列表 GET /api/user/models，返回 { list: Model[] } 或 Model[] */
export async function getModelList() {
  try {
    const data = await requestWithAuth('GET', 'user/models');
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.list)) return data.list;
    return [];
  } catch {
    const raw = localStorage.getItem('user_models');
    if (raw) try { return JSON.parse(raw); } catch (_) {}
    return [];
  }
}

/** 添加模型 POST /api/user/models */
export async function createModel(payload) {
  try {
    return await requestWithAuth('POST', 'user/models', payload);
  } catch {
    const raw = localStorage.getItem('user_models');
    const list = raw ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : [];
    const id = String(Date.now());
    const item = { id, ...payload, created_at: new Date().toISOString() };
    list.push(item);
    localStorage.setItem('user_models', JSON.stringify(list));
    return item;
  }
}

/** 更新模型 PUT /api/user/models/:id */
export async function updateModel(id, payload) {
  try {
    return await requestWithAuth('PUT', `user/models/${encodeURIComponent(id)}`, payload);
  } catch {
    const raw = localStorage.getItem('user_models');
    const list = raw ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : [];
    const idx = list.findIndex((m) => String(m.id) === String(id));
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...payload };
    localStorage.setItem('user_models', JSON.stringify(list));
    return list[idx];
  }
}

/** 删除模型 DELETE /api/user/models/:id */
export async function deleteModel(id) {
  try {
    await requestWithAuth('DELETE', `user/models/${encodeURIComponent(id)}`);
    return true;
  } catch {
    const raw = localStorage.getItem('user_models');
    const list = raw ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : [];
    const next = list.filter((m) => String(m.id) !== String(id));
    localStorage.setItem('user_models', JSON.stringify(next));
    return true;
  }
}

// ---------- 1. 用户与文件树（当前用户由 token 解析） ----------

/** 获取当前用户目录树 GET /api/user/file-tree */
export async function getFileTree() {
  const data = await request('GET', 'user/file-tree');
  const raw = data?.file_tree;
  if (raw === undefined) return [];
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch (_) {
      return [];
    }
  }
  return Array.isArray(raw) ? raw : [];
}

/** 更新当前用户目录树（覆盖保存）PUT /api/user/file-tree */
export async function updateFileTree(fileTree) {
  const data = await request('PUT', 'user/file-tree', {
    file_tree: fileTree,
  });
  return data?.file_tree ?? fileTree;
}

/**
 * 添加数据源（写入 data_sources 表）
 * POST /api/data-sources
 * 请求体：{ type: 'mysql'|'postgresql', config: string }，config 为连接信息的 JSON 字符串
 * 响应：{ id } 或 data 中含 id，返回该 id 供文件树节点 data_source_id 使用
 */
export async function createDataSource(type, config) {
  const ok = await requireAuth();
  if (!ok) return null;
  const data = await request('POST', 'data-sources', { type, config });
  const id = data?.id ?? data?.data_source_id ?? data;
  if (id == null) throw new Error('添加数据源接口未返回 id');
  return id;
}

/**
 * 获取数据源下的表列表（用于文件树展开 mysql 等数据库节点）
 * GET /api/data-sources/:dataSourceId/tables
 * 响应：表数组 [{ id?, name }, ...] 或 ["表名", ...]，统一返回 { id, name }[]
 */
export async function getDataSourceTables(dataSourceId) {
  const raw = await request('GET', `data-sources/${encodeURIComponent(dataSourceId)}/tables`);
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : raw?.list;
  if (!Array.isArray(list)) return [];
  return list.map((item) => {
    if (typeof item === 'string') return { id: `table-${dataSourceId}-${item}`, name: item };
    return {
      id: item.id || `table-${dataSourceId}-${item.name ?? item}`,
      name: item.name ?? item ?? '未命名表',
    };
  });
}

// ---------- 2. 文件（Excel 数据在 content 字段，JSON 字符串） ----------

/**
 * 创建文件 POST /api/files，请求体仅 { content }，当前用户由 token 解析
 */
export async function createFile(content) {
  return request('POST', 'files', {
    content: content !== undefined && content !== null ? (typeof content === 'string' ? content : JSON.stringify(content)) : '{}',
  });
}

/**
 * 获取文件/表内容
 * - 文件：GET /api/files/{file_id}
 * - 表：GET /api/table/{data_source_id}/{table_id}（两参数均在路径中）
 */
export async function getFile(fileId, options = {}) {
  const dsId = options.data_source_id;
  if (dsId != null) {
    return request('GET', `table/${encodeURIComponent(dsId)}/${encodeURIComponent(fileId)}`);
  }
  return request('GET', `files/${encodeURIComponent(fileId)}`);
}

/**
 * 获取文件/表 schema
 * - 文件：GET /api/files/{file_id}/schema
 * - 表：GET /api/table/{data_source_id}/{table_id}/schema
 */
export async function getFileSchema(fileId, options = {}) {
  try {
    const dsId = options.data_source_id;
    if (dsId != null) {
      const data = await request('GET', `table/${encodeURIComponent(dsId)}/${encodeURIComponent(fileId)}/schema`);
      return data?.schema ?? null;
    }
    const data = await request('GET', `files/${encodeURIComponent(fileId)}/schema`);
    return data?.schema ?? null;
  } catch (_) {
    return null;
  }
}

/**
 * 更新文件 content PATCH /api/files/{file_id}（表不支持更新，仅文件可保存）
 */
export async function updateFileContent(fileId, contentJsonString) {
  return request('PATCH', `files/${encodeURIComponent(fileId)}`, { content: contentJsonString });
}

/**
 * 删除文件 DELETE /api/files/{file_id}
 */
export async function deleteFile(fileId) {
  return request('DELETE', `files/${encodeURIComponent(fileId)}`);
}

// ---------- 3. 洞察对话（PandasAI 自然语言问答） ----------

/**
 * 对指定文件数据做自然语言问答 POST /api/insight/chat，请求体仅 file_id, question
 */
export async function insightChat(fileId, question) {
  const ok = await requireAuth();
  if (!ok) return null;
  return request('POST', 'insight/chat', {
    file_id: String(fileId),
    question: String(question).trim(),
  });
}

// ---------- 4. 可视化图表 Series（后端计算） ----------

/**
 * 获取图表 series 数据（由后端按横轴/纵轴及聚合方式计算）
 * POST /api/chart/series
 * @param {Object} payload
 * @param {string} payload.file_id - 文件 ID
 * @param {'bar'|'line'|'pie'} payload.chart_type - 图表类型
 * @param {string[]} payload.x_axis_columns - 横轴列名
 * @param {string[]} payload.y_axis_columns - 纵轴列名
 * @param {Record<string,'sum'|'max'|'min'|'avg'>} [payload.y_axis_aggregation] - 每列聚合方式，默认 max
 * @returns {Promise<{ categories: string[], series: { name: string, data: number[] }[] }>} 响应 data，详见 docs/chart-series-api.md
 */
export async function getChartSeries(payload) {
  const ok = await requireAuth();
  if (!ok) return null;
  return request('POST', 'chart/series', payload);
}

// ---------- 5. 邮箱认证（注册、登录、找回密码） ----------

/** 邮箱注册并登录：邮箱 + 密码直接注册，返回 JWT token */
export async function emailRegister(email, password) {
  return request('POST', 'auth/email/register', { email, password });
}

/** 邮箱 + 密码登录，返回 JWT token */
export async function emailLogin(email, password) {
  return request('POST', 'auth/email/login', { email, password });
}

/** 请求密码重置验证码 */
export async function passwordResetRequest(email) {
  return request('POST', 'auth/password/reset/request', { email });
}

/** 验证密码重置验证码，返回 reset_token */
export async function passwordResetVerify(email, code) {
  return request('POST', 'auth/password/reset/verify', { email, code });
}

/** 确认密码重置：使用 reset_token 设置新密码 */
export async function passwordResetConfirm(email, resetToken, newPassword) {
  return request('POST', 'auth/password/reset/confirm', { email, reset_token: resetToken, new_password: newPassword });
}
