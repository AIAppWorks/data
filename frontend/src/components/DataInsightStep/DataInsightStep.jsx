import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { insightChat } from '../../utils/api';

/**
 * 数据洞察 Step：仅展示当前数据概览，不包含「生成洞察报告」功能。
 */
export default function DataInsightStep({ rawData, fileId, isActive }) {
  const { t } = useTranslation();
  const [errorText, setErrorText] = useState('');
  const [messages, setMessages] = useState([
    { id: 'welcome', from: 'assistant', textKey: 'insight.welcomeMessage' },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    if (!isActive) return;
    if (!fileId) {
      setErrorText(t('insight.selectFileFirst'));
      return;
    }
    setErrorText('');
  }, [isActive, fileId, t]);

  const { basicInfo, previewRows } = useMemo(() => {
    if (!Array.isArray(rawData) || rawData.length === 0) {
      return { basicInfo: null, previewRows: [] };
    }

    const firstSheet = rawData[0] || {};
    let allRows = [];

    if (Array.isArray(firstSheet.data) && firstSheet.data.length > 0) {
      allRows = firstSheet.data.map((row) =>
        Array.isArray(row) ? row.map((c) => (c?.v ?? c ?? '')) : []
      );
    } else if (Array.isArray(firstSheet.celldata) && firstSheet.celldata.length > 0) {
      const rowMap = {};
      let maxCol = 0;
      firstSheet.celldata.forEach((cell) => {
        if (!rowMap[cell.r]) rowMap[cell.r] = [];
        rowMap[cell.r][cell.c] = cell.v?.m ?? cell.v?.v ?? '';
        if (cell.c > maxCol) maxCol = cell.c;
      });
      allRows = Object.keys(rowMap)
        .map(Number)
        .sort((a, b) => a - b)
        .map((r) => {
          const row = rowMap[r];
          const out = [];
          for (let i = 0; i <= maxCol; i++) out.push(row[i] ?? '');
          return out;
        });
    }

    const rowCount = allRows.length > 0 ? allRows.length - 1 : 0;
    const fieldCount = allRows.length > 0 ? (allRows[0] || []).length : 0;
    const basicInfo = {
      sheetName: firstSheet.name || t('insight.unnamedSheet'),
      sheetCount: rawData.length,
      rowCount,
      fieldCount,
      fileId: fileId ? String(fileId) : null,
    };
    const previewRows = allRows.slice(0, 5);
    return { basicInfo, previewRows };
  }, [rawData, fileId, t]);

  const handleSend = async () => {
    const content = chatInput.trim();
    if (!content) return;
    if (!fileId) {
      setErrorText(t('insight.selectFileFirst'));
      return;
    }

    const userMsgId = `user_${Date.now()}`;
    const loadingId = `loading_${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, from: 'user', text: content },
      { id: loadingId, from: 'assistant', textKey: 'insight.thinking', isLoading: true },
    ]);
    setChatInput('');
    setChatLoading(true);
    setErrorText('');

    try {
      const data = await insightChat(fileId, content);
      const answer = data?.answer != null ? String(data.answer) : '';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === loadingId ? { id: loadingId, from: 'assistant', text: answer || '—' } : m
        )
      );
    } catch (e) {
      const status = e?.status;
      let errMsg = e?.message || '请求失败，请稍后重试。';
      if (status === 400) errMsg = '参数不完整或文件数据无效。';
      else if (status === 403) errMsg = '无权访问该文件。';
      else if (status === 404) errMsg = '文件不存在。';
      else if (status === 502) errMsg = '模型调用失败，请稍后重试。';
      else if (status === 503) errMsg = '服务未配置，无法回答。';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === loadingId ? { id: loadingId, from: 'assistant', text: errMsg, isError: true } : m
        )
      );
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="flex-1 min-w-0 h-full overflow-auto">
      <div className="p-6 space-y-4">
        {previewRows.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto max-h-[220px] overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100 z-10">
                  <tr>
                    {previewRows[0].map((cell, j) => (
                      <th
                        key={j}
                        className="px-1.5 py-1 text-left font-medium text-slate-700 border-b border-slate-200 whitespace-nowrap text-[14px]"
                      >
                        {String(cell ?? '')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.slice(1).map((row, ri) => (
                    <tr key={ri} className="border-b border-slate-100 last:border-0 hover:bg-indigo-50/30 transition-colors duration-100">
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className="px-1 py-1 text-slate-700 whitespace-nowrap text-[12px]"
                        >
                          {typeof cell === 'number' && !Number.isNaN(cell)
                            ? (Number.isInteger(cell) ? cell : Number(cell).toFixed(2))
                            : String(cell ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500">
            {basicInfo && (
              <>
                <div>
                  <span className="text-slate-400">{t('insight.sheetName')}</span>
                  <span className="font-medium text-slate-700">
                    {basicInfo.sheetName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">{t('insight.sheetCount')}</span>
                  <span className="font-medium text-slate-700">
                    {basicInfo.sheetCount}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">{t('insight.rowCount')}</span>
                  <span className="font-medium text-slate-700">
                    {basicInfo.rowCount ?? 0}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">{t('insight.fieldCount')}</span>
                  <span className="font-medium text-slate-700">
                    {basicInfo.fieldCount ?? 0}
                  </span>
                </div>
              </>
            )}
          </div>
        </div> */}

        <div className="bg-white border border-slate-200 rounded-xl p-0 overflow-hidden h-[480px] flex flex-col">
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`inline-block rounded-2xl px-3 py-2 text-sm ${
                    m.from === 'user'
                      ? 'bg-indigo-600 text-white'
                      : m.isError
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-gray-50 text-gray-800 border border-gray-200'
                  }`}
                >
                  {m.isLoading ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
                      {t('insight.thinking')}
                    </span>
                  ) : (
                    m.textKey ? t(m.textKey) : m.text
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-200 p-2 flex items-center gap-2">
            <input
              type="text"
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all duration-150"
              placeholder={t('insight.chatPlaceholder')}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!chatInput.trim() || chatLoading}
              className="px-3 py-2 text-sm rounded-lg bg-indigo-600 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-700 transition-all duration-150"
            >
              {t('common.send')}
            </button>
          </div>
        </div>

        {errorText && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-2 text-sm text-amber-800">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <div className="min-w-0">{errorText}</div>
          </div>
        )}
      </div>
    </div>
  );
}
