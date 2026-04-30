import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUserInfo, getModelList, createModel, updateModel, deleteModel } from '../utils/api';

const VENDOR_OPTIONS = [
  { value: '', label: '请选择' },
  { value: 'OpenAI', label: 'OpenAI' },
  { value: 'Anthropic', label: 'Anthropic' },
  { value: 'Google', label: 'Google' },
  { value: '阿里云', label: '阿里云' },
  { value: '腾讯云', label: '腾讯云' },
  { value: '月之暗面', label: '月之暗面' },
  { value: '智谱', label: '智谱' },
  { value: '百川', label: '百川' },
  { value: 'MiniMax', label: 'MiniMax' },
  { value: '其他', label: '其他' },
];

const emptyForm = {
  name: '',
  remark: '',
  vendor: '',
  model_name: '',
  base_url: '',
  token_limit: '',
  price_per_1k: '',
  added_by: '',
};

export default function ConfigPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [list, setList] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const loadList = useCallback(() => {
    setListLoading(true);
    getModelList()
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => setList([]))
      .finally(() => setListLoading(false));
  }, []);

  useEffect(() => {
    getCurrentUserInfo().then((info) => {
      setUser(info);
      setLoading(false);
      if (info) loadList();
    });
  }, [loadList]);

  const handleLogout = () => {
    window.localStorage.removeItem('token');
    navigate('/', { replace: true });
    window.location.reload();
  };

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm, added_by: user?.name || user?.login || '' });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      name: item.name ?? '',
      remark: item.remark ?? '',
      vendor: item.vendor ?? '',
      model_name: item.model_name ?? '',
      base_url: item.base_url ?? '',
      token_limit: item.token_limit != null ? String(item.token_limit) : '',
      price_per_1k: item.price_per_1k != null ? String(item.price_per_1k) : '',
      added_by: item.added_by ?? '',
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitLoading(true);
    const payload = {
      name: form.name.trim(),
      remark: form.remark.trim(),
      vendor: form.vendor.trim(),
      model_name: form.model_name.trim(),
      base_url: form.base_url.trim() || undefined,
      token_limit: form.token_limit.trim() ? Number(form.token_limit) : undefined,
      price_per_1k: form.price_per_1k.trim() ? Number(form.price_per_1k) : undefined,
      added_by: form.added_by.trim() || undefined,
    };
    const p = editingId ? updateModel(editingId, payload) : createModel(payload);
    p.then(() => {
      loadList();
      closeModal();
    }).finally(() => setSubmitLoading(false));
  };

  const handleDelete = (id) => {
    setDeleteConfirm(id);
  };

  const confirmDelete = () => {
    if (!deleteConfirm) return;
    deleteModel(deleteConfirm).then(() => {
      loadList();
      setDeleteConfirm(null);
    });
  };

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

  return (
    <main className="flex-1 flex flex-col min-h-0 overflow-auto bg-slate-50">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <h1 className="text-2xl font-semibold text-slate-900 mb-6">配置</h1>

        {/* 模型列表 */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-medium text-slate-800">模型列表</h2>
              <p className="text-sm text-slate-500 mt-0.5">添加、编辑或删除您的模型配置</p>
            </div>
            <button
              type="button"
              onClick={openAdd}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
            >
              添加模型
            </button>
          </div>
          <div className="overflow-x-auto">
            {listLoading ? (
              <div className="p-8 text-center text-slate-500 text-sm">加载中...</div>
            ) : list.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">暂无模型，点击「添加模型」创建</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-3 px-4 font-medium text-slate-600">名称</th>
                    <th className="text-left py-3 px-4 font-medium text-slate-600">备注</th>
                    <th className="text-left py-3 px-4 font-medium text-slate-600">厂商</th>
                    <th className="text-left py-3 px-4 font-medium text-slate-600">模型名</th>
                    <th className="text-left py-3 px-4 font-medium text-slate-600">base_url</th>
                    <th className="text-right py-3 px-4 font-medium text-slate-600">Token 上限</th>
                    <th className="text-right py-3 px-4 font-medium text-slate-600">单价/千</th>
                    <th className="text-left py-3 px-4 font-medium text-slate-600">添加人</th>
                    <th className="text-right py-3 px-4 font-medium text-slate-600 w-24">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map((row) => (
                    <tr key={row.id} className="hover:bg-indigo-50/30 transition-colors duration-100">
                      <td className="py-2.5 px-4 text-slate-800">{row.name || '-'}</td>
                      <td className="py-2.5 px-4 text-slate-600 max-w-[120px] truncate" title={row.remark}>{row.remark || '-'}</td>
                      <td className="py-2.5 px-4 text-slate-600">{row.vendor || '-'}</td>
                      <td className="py-2.5 px-4 text-slate-700">{row.model_name || '-'}</td>
                      <td className="py-2.5 px-4 text-slate-600 max-w-[160px] truncate" title={row.base_url}>{row.base_url || '-'}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{row.token_limit != null ? row.token_limit : '-'}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{row.price_per_1k != null ? row.price_per_1k : '-'}</td>
                      <td className="py-2.5 px-4 text-slate-600">{row.added_by || '-'}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button type="button" onClick={() => openEdit(row)} className="text-indigo-600 hover:text-indigo-700 mr-2">编辑</button>
                        <button type="button" onClick={() => handleDelete(row.id)} className="text-red-600 hover:text-red-700">删除</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        
      </div>

      {/* 添加/编辑 弹窗 */}
      {modalOpen && (
        <div className="fixed inset-0 z-[100010] flex items-center justify-center p-4 bg-black/50" onClick={closeModal}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-lg font-medium text-slate-800">{editingId ? '编辑模型' : '添加模型'}</h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">名称 <span className="text-red-500">*</span></label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">备注</label>
                <input
                  value={form.remark}
                  onChange={(e) => setForm((f) => ({ ...f, remark: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">厂商</label>
                <select
                  value={form.vendor}
                  onChange={(e) => setForm((f) => ({ ...f, vendor: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm bg-white"
                >
                  {VENDOR_OPTIONS.map((opt) => (
                    <option key={opt.value || 'empty'} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">模型名</label>
                <input
                  value={form.model_name}
                  onChange={(e) => setForm((f) => ({ ...f, model_name: e.target.value }))}
                  placeholder="如 gpt-4o-mini"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">base_url</label>
                <input
                  type="url"
                  value={form.base_url}
                  onChange={(e) => setForm((f) => ({ ...f, base_url: e.target.value }))}
                  placeholder="https://api.openai.com/v1"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Token 上限</label>
                <input
                  type="number"
                  min={0}
                  value={form.token_limit}
                  onChange={(e) => setForm((f) => ({ ...f, token_limit: e.target.value }))}
                  placeholder="如 128000"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">单价（每千 Token）</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={form.price_per_1k}
                  onChange={(e) => setForm((f) => ({ ...f, price_per_1k: e.target.value }))}
                  placeholder="如 0.15"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">添加人</label>
                <input
                  value={form.added_by}
                  onChange={(e) => setForm((f) => ({ ...f, added_by: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm"
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button type="submit" disabled={submitLoading} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
                  {submitLoading ? '保存中...' : '保存'}
                </button>
                <button type="button" onClick={closeModal} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50">
                  取消
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 删除确认 */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[100010] flex items-center justify-center p-4 bg-black/50" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <p className="text-slate-700 mb-4">确定要删除该模型吗？</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteConfirm(null)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50">取消</button>
              <button type="button" onClick={confirmDelete} className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700">删除</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
