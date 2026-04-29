/**
 * 埋点：攒批 + 异步上报，不阻塞用户操作。
 * - 仅登录状态下上报（带 Authorization: Bearer token）
 * - 请求体格式：直接为事件数组 [{ event_id, event_time, ...payload }, ...]
 */
import { getToken } from './api';
import { env } from '../config/env';

const BASE = (env.apiBaseUrl || 'http://localhost:8090').replace(/\/$/, '');
const EVENT_LOG_URL = `${BASE}/api/event-log`;

const BATCH_SIZE = 10;
const FLUSH_INTERVAL_MS = 4000;

let queue = [];
let timer = null;

function scheduleFlush() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flush();
  }, FLUSH_INTERVAL_MS);
}

/**
 * 异步上报一批事件（不 await，不阻塞）；未登录则不发送
 */
function flush() {
  if (queue.length === 0) return;
  const token = getToken();
  if (!token) {
    queue = [];
    return;
  }
  const batch = queue.slice();
  queue = [];

  const body = JSON.stringify(
    batch.map((e) => ({
      event_id: e.event_id,
      event_time: e.event_time,
      ...e.payload,
    }))
  );

  fetch(EVENT_LOG_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body,
  }).catch(() => {});
}

/**
 * 记录一条埋点（入队，满足条件时攒批上报）
 * @param {string} eventId - 如 'step_click' | 'file_select' | 'file_save' | 'file_create' | 'file_rename' | 'file_delete' | 'folder_toggle' | 'insight_request' | 'chart_type_change' | 'tree_collapse'
 * @param {object} payload - 额外字段，会与 event_id、event_time 一起上报
 */
export function log(eventId, payload = {}) {
  queue.push({
    event_id: eventId,
    event_time: Date.now(),
    payload: typeof payload === 'object' && payload !== null ? payload : {},
  });
  if (queue.length >= BATCH_SIZE) {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    flush();
  } else {
    scheduleFlush();
  }
}

/**
 * 页面卸载时上报剩余事件（sendBeacon，不阻塞关闭）
 */
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (queue.length === 0) return;
    const token = getToken();
    if (!token) return;
    const body = JSON.stringify(
      queue.map((e) => ({ event_id: e.event_id, event_time: e.event_time, ...e.payload }))
    );
    const blob = new Blob([body], { type: 'application/json' });
    try {
      navigator.sendBeacon?.(EVENT_LOG_URL, blob);
    } catch (_) {}
  });
}
