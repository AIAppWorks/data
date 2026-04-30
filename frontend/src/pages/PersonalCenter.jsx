import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { getCurrentUserInfo, getTokenUsage, getModelConfig, updateModelConfig } from '../utils/api';

const MODEL_OPTIONS = [
  { id: 'gpt-4o', label: 'GPT-4o' },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
  { id: 'claude-3-5-sonnet', label: 'Claude 3.5 Sonnet' },
  { id: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
  { id: 'custom', label: '自定义' },
];

export default function PersonalCenter() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usage, setUsage] = useState(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [modelConfig, setModelConfig] = useState({ model_id: 'gpt-4o-mini', api_base: '', api_key_masked: '' });
  const [modelSaving, setModelSaving] = useState(false);
  const [modelSaveOk, setModelSaveOk] = useState(false);

  useEffect(() => {
    if (location.hash === '#token') {
      const el = document.getElementById('token');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  useEffect(() => {
    getCurrentUserInfo().then((info) => {
      setUser(info);
      setLoading(false);
      if (!info) return;
      getModelConfig().then((cfg) => {
        if (cfg && typeof cfg === 'object') setModelConfig((c) => ({ ...c, ...cfg }));
        else {
          const local = localStorage.getItem('user_model_config');
          if (local) try { const parsed = JSON.parse(local); setModelConfig((c) => ({ ...c, ...parsed })); } catch (_) {}
        }
      }).catch(() => {
        const local = localStorage.getItem('user_model_config');
        if (local) try { const parsed = JSON.parse(local); setModelConfig((c) => ({ ...c, ...parsed })); } catch (_) {}
      });
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    setUsageLoading(true);
    getTokenUsage()
      .then((data) => setUsage(data))
      .catch(() => setUsage(null))
      .finally(() => setUsageLoading(false));
  }, [user]);

  const handleLogout = () => {
    window.localStorage.removeItem('token');
    navigate('/', { replace: true });
    window.location.reload();
  };

  const handleModelSubmit = (e) => {
    e.preventDefault();
    setModelSaving(true);
    setModelSaveOk(false);
    const payload = { model_id: modelConfig.model_id, api_base: modelConfig.api_base || undefined };
    updateModelConfig(payload)
      .then(() => {
        setModelSaveOk(true);
        setTimeout(() => setModelSaveOk(false), 2000);
      })
      .catch(() => {
        localStorage.setItem('user_model_config', JSON.stringify(payload));
        setModelSaveOk(true);
        setTimeout(() => setModelSaveOk(false), 2000);
      })
      .finally(() => setModelSaving(false));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <span className="text-slate-500">加载中...</span>
      </div>
    );
  }

  if (!user) {
    navigate('/login', { replace: true });
    return null;
  }

  const usageList = Array.isArray(usage?.list) ? usage.list : [];
  const usageSummary = usage?.summary || { total_prompt_tokens: 0, total_completion_tokens: 0, total_requests: 0 };

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader />

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        <h1 className="text-2xl font-semibold text-slate-900">个人中心</h1>

        {/* 模型配置 */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-medium text-slate-800">模型配置</h2>
            <p className="text-sm text-slate-500 mt-0.5">选择或配置您使用的 AI 模型</p>
          </div>
          <form onSubmit={handleModelSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">默认模型</label>
              <select
                value={modelConfig.model_id}
                onChange={(e) => setModelConfig((c) => ({ ...c, model_id: e.target.value }))}
                className="w-full max-w-xs h-10 px-3 rounded-lg border border-slate-200 bg-white text-slate-800 text-sm"
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>
            {modelConfig.model_id === 'custom' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">API 地址（可选）</label>
                <input
                  type="url"
                  value={modelConfig.api_base || ''}
                  onChange={(e) => setModelConfig((c) => ({ ...c, api_base: e.target.value }))}
                  placeholder="https://api.openai.com/v1"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm placeholder:text-slate-400"
                />
              </div>
            )}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={modelSaving}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
              >
                {modelSaving ? '保存中...' : '保存配置'}
              </button>
              {modelSaveOk && <span className="text-sm text-emerald-600">已保存</span>}
            </div>
          </form>
        </section>

        {/* Token 消耗 */}
        <section id="token" className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden scroll-mt-4">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-medium text-slate-800">Token 消耗</h2>
            <p className="text-sm text-slate-500 mt-0.5">您每次请求消耗的 Token 统计</p>
          </div>
          <div className="p-6">
            {usageLoading ? (
              <p className="text-sm text-slate-500">加载中...</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="rounded-lg bg-slate-50 p-4">
                    <p className="text-xs text-slate-500 uppercase tracking-wider">总请求数</p>
                    <p className="text-xl font-semibold text-slate-800 mt-1">{usageSummary.total_requests ?? 0}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-4">
                    <p className="text-xs text-slate-500 uppercase tracking-wider">输入 Token</p>
                    <p className="text-xl font-semibold text-slate-800 mt-1">{usageSummary.total_prompt_tokens ?? 0}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-4">
                    <p className="text-xs text-slate-500 uppercase tracking-wider">输出 Token</p>
                    <p className="text-xl font-semibold text-slate-800 mt-1">{usageSummary.total_completion_tokens ?? 0}</p>
                  </div>
                </div>
                {usageList.length > 0 ? (
                  <div className="border border-slate-200 rounded-lg overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="text-left py-2 px-3 font-medium text-slate-600 max-w-[120px]">question</th>
                          <th className="text-left py-2 px-3 font-medium text-slate-600 max-w-[120px]">answer</th>
                          <th className="text-left py-2 px-3 font-medium text-slate-600">tokens</th>
                          <th className="text-left py-2 px-3 font-medium text-slate-600">model</th>
                          <th className="text-left py-2 px-3 font-medium text-slate-600">username</th>
                          <th className="text-left py-2 px-3 font-medium text-slate-600">created_at</th>
                          <th className="text-left py-2 px-3 font-medium text-slate-600 max-w-[140px]">file_name</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {usageList.slice(0, 20).map((row, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 text-slate-700 max-w-[120px] truncate" title={row.question}>{row.question ? String(row.question).slice(0, 16) + (String(row.question).length > 16 ? '…' : '') : '-'}</td>
                            <td className="py-2 px-3 text-slate-700 max-w-[120px] truncate" title={row.answer}>{row.answer ? String(row.answer).slice(0, 16) + (String(row.answer).length > 16 ? '…' : '') : '-'}</td>
                            <td className="py-2 px-3 text-slate-700 font-mono text-xs">
                              {row.total_tokens != null
                                ? `${row.total_tokens}(${(row.prompt_tokens ?? '-')}+${(row.completion_tokens ?? '-')})`
                                : '-'}
                            </td>
                            <td className="py-2 px-3 text-slate-600 max-w-[100px] truncate" title={row.model}>{row.model ?? '-'}</td>
                            <td className="py-2 px-3 text-slate-600">{row.username ?? '-'}</td>
                            <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{row.created_at ?? '-'}</td>
                            <td className="py-2 px-3 text-slate-600 max-w-[140px] truncate" title={row.file_name}>{row.file_name ?? '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">暂无使用记录，或后端未提供接口</p>
                )}
              </>
            )}
          </div>
        </section>

        {/* 退出登录 */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-medium text-slate-800">账号</h2>
          </div>
          <div className="p-6">
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-lg border border-red-200 bg-white text-red-600 text-sm font-medium hover:bg-red-50"
            >
              退出登录
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
