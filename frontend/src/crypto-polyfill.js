/**
 * 浏览器端 crypto polyfill，供 react-oauth2-pkce 使用。
 * Node 的 crypto.randomBytes / createHash 在浏览器中不存在，此处用 Web Crypto API + js-sha256 替代。
 */
import { Buffer } from 'buffer';
import { sha256 } from 'js-sha256';

export function randomBytes(size) {
  const arr = new Uint8Array(size);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  }
  return Buffer.from(arr);
}

export function createHash(algorithm) {
  let data = null;
  return {
    update(buf) {
      data = buf;
      return this;
    },
    digest() {
      const bytes = data instanceof Uint8Array || Buffer.isBuffer(data)
        ? sha256.array(new Uint8Array(data))
        : sha256.array(String(data));
      return Buffer.from(bytes);
    },
  };
}
