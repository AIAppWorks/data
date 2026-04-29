import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUserInfo, getTokenUsage } from '../utils/api';

const PAGE_SIZE = 10;

export default function TokenUsagePage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [list, setList] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [listLoading, setListLoading] = useState(false);

  useEffect(() => {
    getCurrentUserInfo().then((info) => {
      setUser(info);
      setLoading(false);
    });
  }, []);

  const loadSummary = useCallback(() => {
    getTokenUsage()
      .then((data) => {
        if (!data) return;
        if (data.summary) setSummary(data.summary);
        else if (typeof data.summary?.total_requests === 'number') setSummary(data.summary);
        else if (typeof data.total_requests === 'number' || typeof data.total_prompt_tokens === 'number') setSummary(data);
      })
      .catch(() => setSummary(null));
  }, []);

  const loadList = useCallback((pageNum = 1) => {
    if (!user) return;
    setListLoading(true);
    getTokenUsage({ page: pageNum, page_size: PAGE_SIZE })
      .then((data) => {
        const arr = Array.isArray(data?.list) ? data.list : (Array.isArray(data) ? data : []);
        setList(arr);
        setTotal(data?.total ?? arr.length);
        if (data?.summary) setSummary(data.summary);
      })
      .catch(() => {
        setList([]);
        setTotal(0);
      })
      .finally(() => setListLoading(false));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    loadSummary();
  }, [user, loadSummary]);

  useEffect(() => {
    loadList(page);
  }, [page, loadList]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <span className="text-slate-500">加载中...</span>
      </div>
    );
  }

  if (!user) {
    navigate('/login', { replace: true });
    return null;
  }

  const s = summary || {};
  const totalRequests = s.total_requests ?? 0;
  const totalPrompt = s.total_prompt_tokens ?? 0;
  const totalCompletion = s.total_completion_tokens ?? 0;
  const totalTokens = s.total_tokens ?? ((totalPrompt + totalCompletion) || 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const cellTruncate = (str, max = 24) => {
    if (str == null || str === '') return '-';
    const s = String(str);
    return s.length > max ? s.slice(0, max) + '…' : s;
  };

  return (
    <main className="flex-1 flex flex-col min-h-0 overflow-auto bg-slate-50">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <h1 className="text-2xl font-semibold text-slate-900 mb-6">Token 消耗</h1>

        {/* 总消耗情况 */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-medium text-slate-800">总消耗情况</h2>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wider">总请求数</p>
                <p className="text-xl font-semibold text-slate-800 mt-1">{totalRequests}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wider">输入 Token</p>
                <p className="text-xl font-semibold text-slate-800 mt-1">{totalPrompt}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wider">输出 Token</p>
                <p className="text-xl font-semibold text-slate-800 mt-1">{totalCompletion}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wider">总 Token</p>
                <p className="text-xl font-semibold text-slate-800 mt-1">{totalTokens}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 消耗列表 + 翻页 */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-medium text-slate-800">消耗列表</h2>
          </div>
          <div className="p-6">
            {listLoading ? (
              <p className="text-sm text-slate-500 py-4">加载中...</p>
            ) : list.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">暂无使用记录</p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="text-left py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap max-w-[140px]">question</th>
                        <th className="text-left py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap max-w-[140px]">answer</th>
                        <th className="text-left py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap">tokens</th>
                        <th className="text-left py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap">model</th>
                        <th className="text-left py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap">username</th>
                        <th className="text-left py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap">created_at</th>
                        <th className="text-left py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap max-w-[160px]">file_name</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {list.map((row, i) => (
                        <tr key={row.id ?? i} className="hover:bg-slate-50/50">
                          <td className="py-2 px-3 text-slate-700 max-w-[140px] truncate" title={row.question}>{cellTruncate(row.question, 20)}</td>
                          <td className="py-2 px-3 text-slate-700 max-w-[140px] truncate" title={row.answer}>{cellTruncate(row.answer, 20)}</td>
                          <td className="py-2 px-3 text-slate-700 font-mono text-xs">
                            {row.total_tokens != null
                              ? `${row.total_tokens}(${(row.prompt_tokens ?? '-')}+${(row.completion_tokens ?? '-')})`
                              : '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-600 max-w-[100px] truncate" title={row.model}>{row.model ?? '-'}</td>
                          <td className="py-2 px-3 text-slate-600">{row.username ?? '-'}</td>
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{row.created_at ?? '-'}</td>
                          <td className="py-2 px-3 text-slate-600 max-w-[160px] truncate" title={row.file_name}>{row.file_name ?? '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
                  <span className="text-sm text-slate-500">
                    共 {total} 条，第 {page} / {totalPages} 页
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1 || listLoading}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      上一页
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page >= totalPages || listLoading}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      下一页
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
