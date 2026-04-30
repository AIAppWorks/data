import React, { useState, useEffect } from 'react';

const DB_TYPES = [
  { value: 'mysql', label: 'MySQL' },
  { value: 'postgresql', label: 'PostgreSQL' },
];

const emptyForm = {
  name: '',
  host: '',
  port: '',
  dbname: '',
  user: '',
  password: '',
  dbType: 'mysql',
};

/**
 * 添加/编辑数据库弹窗：录入 host、port、dbname、用户名、密码、连接名称等。
 * isEditMode + initialValues 时为编辑模式，预填表单。
 */
export default function AddDatabaseModal({ open, onClose, onSubmit, defaultName = '新建数据库', isEditMode = false, initialValues }) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (open) {
      if (isEditMode && initialValues) {
        const conn = initialValues.connectionInfo || {};
        setForm({
          name: initialValues.name ?? '',
          host: conn.host ?? '',
          port: conn.port != null ? String(conn.port) : '',
          dbname: conn.dbname ?? '',
          user: conn.user ?? '',
          password: conn.password ?? '',
          dbType: initialValues.dbType || 'mysql',
        });
      } else {
        setForm({ ...emptyForm, name: defaultName, dbType: 'mysql' });
      }
    }
  }, [open, defaultName, isEditMode, initialValues]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      name: form.name.trim() || defaultName,
      host: form.host.trim(),
      port: form.port.trim() ? Number(form.port) : (form.dbType === 'mysql' ? 3306 : 5432),
      dbname: form.dbname.trim(),
      user: form.user.trim(),
      password: form.password,
      dbType: form.dbType || 'mysql',
    };
    onSubmit(payload);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100010] flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-lg font-medium text-slate-800">{isEditMode ? '编辑数据库连接' : '添加数据库连接'}</h3>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">连接名称 <span className="text-red-500">*</span></label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="在树中显示的名称"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">数据库类型</label>
            <select
              value={form.dbType}
              onChange={(e) => setForm((f) => ({ ...f, dbType: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {DB_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Host <span className="text-red-500">*</span></label>
            <input
              value={form.host}
              onChange={(e) => setForm((f) => ({ ...f, host: e.target.value }))}
              placeholder="127.0.0.1 或域名"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">端口</label>
            <input
              type="number"
              min={1}
              max={65535}
              value={form.port}
              onChange={(e) => setForm((f) => ({ ...f, port: e.target.value }))}
              placeholder={form.dbType === 'mysql' ? '3306' : '5432'}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">数据库名 (dbname) <span className="text-red-500">*</span></label>
            <input
              value={form.dbname}
              onChange={(e) => setForm((f) => ({ ...f, dbname: e.target.value }))}
              placeholder="数据库名称"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">用户名 <span className="text-red-500">*</span></label>
            <input
              value={form.user}
              onChange={(e) => setForm((f) => ({ ...f, user: e.target.value }))}
              placeholder="登录用户名"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">密码</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="登录密码"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
              autoComplete="off"
            />
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2">
              确定
            </button>
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50">
              取消
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
