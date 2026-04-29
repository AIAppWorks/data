/**
 * 前端用户唯一标识（游客）
 * 首次打开生成并存入 localStorage，永不改变；后续请求可携带此 ID 作为用户唯一标识。
 */
const STORAGE_KEY = 'ddi_user_id';
const JUST_CREATED_FLAG = 'ddi_user_just_created';

function randomSegment() {
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  let s = '';
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function timeSegment() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${y}${m}${d}${h}${min}`;
}

/**
 * 生成新的用户 ID，格式：user_xxxx_202502261226
 */
export function generateUserId() {
  return `user_${randomSegment()}_${timeSegment()}`;
}

/**
 * 本地是否已有 user_id（用于判断是否需要请求注册接口）
 */
export function hasUserId() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return typeof val === 'string' && val.length > 0;
  } catch (_) {
    return false;
  }
}

/**
 * 获取当前用户 ID（若本地无则生成并持久化，保证永不改变）
 * 本次会话内首次生成时会在 sessionStorage 打标，供 initUserAndTree 决定是否请求注册接口。
 * @returns {string} 例如 "user_afkh_202502261226"
 */
export function getOrCreateUserId() {
  try {
    let id = localStorage.getItem(STORAGE_KEY);
    if (!id || typeof id !== 'string') {
      id = generateUserId();
      localStorage.setItem(STORAGE_KEY, id);
      try {
        sessionStorage.setItem(JUST_CREATED_FLAG, '1');
      } catch (_) {}
    }
    return id;
  } catch (_) {
    return generateUserId();
  }
}

/**
 * 本次会话是否刚生成过 user_id（任一处调用 getOrCreateUserId 导致新生成则为 true）
 * 用于 initUserAndTree 判断是否需要请求 POST /api/users/register；消费后应调用 clearJustCreatedFlag()。
 */
export function wasUserIdJustCreated() {
  try {
    return sessionStorage.getItem(JUST_CREATED_FLAG) === '1';
  } catch (_) {
    return false;
  }
}

/**
 * 清除「刚生成 user_id」标记，避免重复请求注册
 */
export function clearJustCreatedFlag() {
  try {
    sessionStorage.removeItem(JUST_CREATED_FLAG);
  } catch (_) {}
}

/**
 * 用于界面展示的游客标识（去掉 "user_" 前缀，加上 "游客_"）
 * @returns {string} 例如 "游客_afkh_202502261226"
 */
export function getGuestDisplayId() {
  const id = getOrCreateUserId();
  const suffix = id.startsWith('user_') ? id.slice(5) : id;
  return `游客_${suffix}`;
}
