import { env } from '../../config/env';

/**
 * 环境标签 - 显示当前是测试/生产
 */
export default function EnvironmentBadge() {
  if (env.appEnv === 'development') return null;

  const isTest = env.isTest;
  return (
    <span
      className={`
        inline-flex items-center px-2 py-0.5 rounded text-xs font-medium
        ${isTest ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}
      `}
    >
      {isTest ? '测试环境' : '生产环境'}
    </span>
  );
}
