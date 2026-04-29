/**
 * 环境配置
 * 根据 VITE_APP_ENV 区分测试和生产环境
 */
export const env = {
  mode: import.meta.env.MODE,
  appEnv: import.meta.env.VITE_APP_ENV || 'development',
  appTitle: import.meta.env.VITE_APP_TITLE || '数据上传',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '',
  isTest: import.meta.env.VITE_APP_ENV === 'test',
  isProduction: import.meta.env.VITE_APP_ENV === 'production',
};
