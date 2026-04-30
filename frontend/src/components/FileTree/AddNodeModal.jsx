import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { FileUp } from 'lucide-react';

const emptyDbForm = {
  name: '',
  host: '',
  port: '3306',
  dbname: '',
  user: '',
  password: '',
};

/**
 * 添加节点弹窗：选择资源类型（文件/文件夹/MySQL 数据源），与「我的数据」右侧「+」保持一致。
 * 根目录下仅展示：文件夹、MySQL 数据源；文件夹下展示：文件、文件夹、MySQL 数据源。
 */
export default function AddNodeModal({
  open,
  onClose,
  onAddFile,
  onAddFolder,
  onAddDatabase,
  showFileOption = false,
  defaultFolderName = '新建文件夹',
  defaultDatabaseName = '新建数据库',
}) {
  const [activeTab, setActiveTab] = useState(showFileOption ? 'file' : 'folder');
  const [fileName, setFileName] = useState('新建表格.xlsx');
  const [folderName, setFolderName] = useState(defaultFolderName);
  const [dbForm, setDbForm] = useState(emptyDbForm);

  useEffect(() => {
    if (open) {
      setActiveTab(showFileOption ? 'file' : 'folder');
      setFileName('新建表格.xlsx');
      setFolderName(defaultFolderName);
      setDbForm({ ...emptyDbForm, name: defaultDatabaseName, port: '3306' });
    }
  }, [open, showFileOption, defaultFolderName, defaultDatabaseName]);

  if (!open) return null;

  const convertSheetToFortune = (worksheet) => {
    const celldata = [];
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const cellAddress = XLSX.utils.encode_cell({ r, c });
        const cell = worksheet[cellAddress];
        if (cell) {
          celldata.push({
            r, c,
            v: {
              v: cell.v,
              m: cell.w || String(cell.v),
              ct: { fa: 'General', t: cell.t === 'n' ? 'n' : 's' },
              bl: r === 0 ? 1 : 0,
              ht: cell.t === 'n' ? 2 : 1,
              vt: 1,
            },
          });
        }
      }
    }
    return celldata;
  };

  const handleCreateEmpty = () => {
    onAddFile?.(fileName.trim() || '新建表格.xlsx', null);
    onClose();
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const name = file.name;
    const isCsv = /\.csv$/i.test(name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const ab = evt.target.result;
        const u8 = new Uint8Array(ab);
        const options = isCsv ? { type: 'array', codepage: 936 } : { type: 'array' };
        const workbook = XLSX.read(u8, options);
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const fortuneData = [{
          name: firstSheetName || 'Sheet1',
          celldata: convertSheetToFortune(worksheet),
          status: 1,
          order: 0,
          config: {},
        }];
        onAddFile?.(name, fortuneData);
        onClose();
      } catch (err) {
        console.error('解析文件失败', err);
        alert('解析文件失败，请确保为有效的 CSV/Excel 文件');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleFolderSubmit = (e) => {
    e.preventDefault();
    const name = folderName.trim() || defaultFolderName;
    onAddFolder(name);
    onClose();
  };

  const handleDatabaseSubmit = (e) => {
    e.preventDefault();
    const payload = {
      name: dbForm.name.trim() || defaultDatabaseName,
      host: dbForm.host.trim(),
      port: dbForm.port.trim() ? Number(dbForm.port) : 3306,
      dbname: dbForm.dbname.trim(),
      user: dbForm.user.trim(),
      password: dbForm.password,
      dbType: 'mysql',
    };
    onAddDatabase(payload);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100010] flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-lg font-medium text-slate-800">添加</h3>
        </div>

        {/* 选项卡 */}
        <div className="flex border-b border-slate-100">
          {showFileOption && (
            <button
              type="button"
              onClick={() => setActiveTab('file')}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                activeTab === 'file'
                  ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/50'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
              }`}
            >
              文件
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('folder')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${
              activeTab === 'folder'
                ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/50'
                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
            }`}
          >
            文件夹
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('database')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${
              activeTab === 'database'
                ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/50'
                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
            }`}
          >
            MySQL 数据源
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 min-h-0">
          {activeTab === 'file' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">文件名</label>
                <input
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="新建表格.xlsx"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCreateEmpty}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                  创建空文件
                </button>
                <label className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50 cursor-pointer">
                  <FileUp size={16} />
                  <span>导入文件</span>
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </label>
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50">
                  取消
                </button>
              </div>
            </div>
          )}
          {activeTab === 'folder' && (
            <form onSubmit={handleFolderSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">文件夹名称 <span className="text-red-500">*</span></label>
                <input
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder="新建文件夹"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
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
          )}

          {activeTab === 'database' && (
            <form onSubmit={handleDatabaseSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">连接名称 <span className="text-red-500">*</span></label>
                <input
                  value={dbForm.name}
                  onChange={(e) => setDbForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="在树中显示的名称"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Host <span className="text-red-500">*</span></label>
                <input
                  value={dbForm.host}
                  onChange={(e) => setDbForm((f) => ({ ...f, host: e.target.value }))}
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
                  value={dbForm.port}
                  onChange={(e) => setDbForm((f) => ({ ...f, port: e.target.value }))}
                  placeholder="3306"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">数据库名 (dbname) <span className="text-red-500">*</span></label>
                <input
                  value={dbForm.dbname}
                  onChange={(e) => setDbForm((f) => ({ ...f, dbname: e.target.value }))}
                  placeholder="数据库名称"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">用户名 <span className="text-red-500">*</span></label>
                <input
                  value={dbForm.user}
                  onChange={(e) => setDbForm((f) => ({ ...f, user: e.target.value }))}
                  placeholder="登录用户名"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">密码</label>
                <input
                  type="password"
                  value={dbForm.password}
                  onChange={(e) => setDbForm((f) => ({ ...f, password: e.target.value }))}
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
          )}
        </div>
      </div>
    </div>
  );
}
