import { useMemo, useCallback, useRef, useEffect, useState } from 'react';
import { Workbook } from "@fortune-sheet/react";
import "@fortune-sheet/react/dist/index.css";
import { loadFileContent, saveFileContent, stripAllNullRowsFromContent, getDataSourceIdForNode } from '../../utils/fileTreeApi';
import { log } from '../../utils/eventLog';
import { CheckCircle, AlertCircle } from 'lucide-react';

/**
 * 数据准备 Step：仅渲染右侧表格区域，左侧文件树由 UploadPage 的 LeftPanel 统一提供。
 * 负责当前选中文件的 content 加载、Workbook 编辑与保存。
 */
/** 新建文件默认表：FortuneSheet 用 Workbook 的 row/column 控制空表行列数，sheet 里用 row/column 也可 */
const EMPTY_WORKBOOK = [{ name: 'Sheet1', id: '0', celldata: [], status: 1, row: 20, column: 20 }];

function findFileById(nodes, id) {

  if (id == null) return null;
  const idStr = String(id);
  for (const node of nodes) {
    if (String(node.id) === idStr) return node;
    if (node.children) {
      const found = findFileById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

export default function DataPreparationStep({
  treeData,
  setTreeData,
  activeFileId,
  onDataChange,
  treeLoading = false,
  visible,
}) {
  const workbookRef = useRef(null);
  const lastSyncedId = useRef(null);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ show: true, message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast((t) => ({ ...t, show: false }));
      toastTimerRef.current = null;
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // 树里可能存的是 FortuneSheet 内部格式（只有 data 2D），Workbook 初始化需要 celldata，故这里统一转出 celldata
  const dataToCelldata = (data) => {
    if (!Array.isArray(data) || data.length === 0) return [];
    const out = [];
    for (let r = 0; r < data.length; r++) {
      const row = data[r];
      if (!Array.isArray(row)) continue;
      for (let c = 0; c < row.length; c++) {
        const raw = row[c];
        if (raw == null) continue;
        const v = raw && typeof raw === 'object' && 'v' in raw ? raw : { v: raw, m: String(raw), ct: { fa: 'General', t: typeof raw === 'number' ? 'n' : 's' } };
        out.push({ r, c, v });
      }
    }
    return out;
  };

  const normalizeContent = (content) => {
    if (!Array.isArray(content) || content.length === 0) return EMPTY_WORKBOOK;
    return content.map((s) => {
      const hasCelldata = Array.isArray(s?.celldata) && s.celldata.length > 0;
      const hasData = Array.isArray(s?.data);
      const celldata = hasCelldata ? s.celldata : (hasData ? dataToCelldata(s.data) : []);
      return { ...s, celldata };
    });
  };

  const activeFile = useMemo(() => {
    const file = findFileById(treeData, activeFileId);
    const content = normalizeContent(file?.content);
    const contentLoaded = file?.content != null;
    return file ? { ...file, content, contentLoaded } : { id: null, content: EMPTY_WORKBOOK, contentLoaded: false };
  }, [treeData, activeFileId]);

  useEffect(() => {
    const fileId = activeFile?.id;
    if (fileId == null) return;
    const fileIdStr = String(fileId);
    if (fileIdStr === String(lastSyncedId.current)) return;
    lastSyncedId.current = fileId;
    if (activeFile.contentLoaded) {
      onDataChange?.(activeFile.content);
      return;
    }
    const dataSourceId = getDataSourceIdForNode(treeData, fileId);
    const loadOptions = dataSourceId != null ? { data_source_id: dataSourceId } : {};
    loadFileContent(fileId, loadOptions)
      .then(({ content, schema }) => {
        setTreeData((prev) => {
          const updateNodes = (nodes) => nodes.map((node) => {
            if (String(node.id) === fileIdStr && (node.type === 'file' || node.type === 'table')) {
              return { ...node, content, schema: schema ?? undefined };
            }
            if (node.children) return { ...node, children: updateNodes(node.children) };
            return node;
          });
          return updateNodes(prev);
        });
        onDataChange?.(content);
      })
      .catch(() => {
        onDataChange?.([{ name: 'Sheet1', id: '0', celldata: [], status: 1 }]);
      });
  }, [activeFile?.id, activeFile?.contentLoaded, onDataChange, setTreeData, treeData]);

  const onWorkbookChange = useCallback((data) => {
    if (activeFileId == null) return;
    const idStr = String(activeFileId);
    setTreeData((prev) => {
      const updateNodes = (nodes) => nodes.map((node) => {
        if (String(node.id) === idStr && (node.type === 'file' || node.type === 'table')) return { ...node, content: data };
        if (node.children) return { ...node, children: updateNodes(node.children) };
        return node;
      });
      return updateNodes(prev);
    });
  }, [activeFileId]);

  // 仅文件支持保存；表数据只读，不支持更新
  const isTable = useMemo(
    () => getDataSourceIdForNode(treeData, activeFileId) != null,
    [treeData, activeFileId]
  );

  const handleSaveClick = useCallback(() => {
    if (isTable) {
      showToast('表数据不支持保存，仅可查看', 'warn');
      return;
    }
    const instance = workbookRef.current;
    if (!instance || typeof instance.getAllSheets !== 'function') return;
    if (!activeFileId) {
      showToast('请先选择要保存的文件', 'warn');
      return;
    }
    let sheetData = null;
    try {
      sheetData = instance.getAllSheets();
    } catch (e) {
      console.error('FortuneSheet getAllSheets 失败:', e);
      return;
    }
    if (sheetData == null) return;
    const stripped = stripAllNullRowsFromContent(sheetData);
    saveFileContent(activeFileId, stripped)
      .then(() => {
        const idStr = String(activeFileId);
        setTreeData((prev) => {
          const updateNodes = (nodes) => nodes.map((node) => {
            if (String(node.id) === idStr && node.type === 'file') return { ...node, content: stripped };
            if (node.children) return { ...node, children: updateNodes(node.children) };
            return node;
          });
          return updateNodes(prev);
        });
        log('file_save', { file_id: activeFileId });
        showToast('保存成功');
      })
      .catch((err) => {
        console.error('保存失败', err);
        showToast('保存失败', 'error');
      });
  }, [activeFileId, isTable, showToast]);

  useEffect(() => {
    if (!visible) return;

    const timer = setTimeout(() => {
      window.dispatchEvent(new Event("resize"));
    }, 50);

    return () => clearTimeout(timer);
  }, [visible]);

  const customToolbarItems = useMemo(() => {
    if (isTable) return [];
    return [{ key: 'save', tooltip: '保存', onClick: handleSaveClick, icon: '💾', style: { fontSize: '10px' } }];
  }, [handleSaveClick, isTable]);

  const showWorkbook = !treeLoading && activeFile.contentLoaded;
  const isSuccess = toast.type === 'success';
  const isWarn = toast.type === 'warn';
  return (
    <div className="flex-1 min-w-0 h-full overflow-hidden flex flex-col relative">
      {toast.show && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2 px-4 py-2.5 rounded-lg shadow-lg border"
          style={{
            backgroundColor: isSuccess ? '#f0fdf4' : isWarn ? '#fffbeb' : '#fef2f2',
            borderColor: isSuccess ? '#86efac' : isWarn ? '#fcd34d' : '#fca5a5',
            color: isSuccess ? '#166534' : isWarn ? '#b45309' : '#b91c1c',
            animation: 'toastIn 0.3s ease-out',
          }}
          role="alert"
        >
          {isSuccess && <CheckCircle size={18} className="shrink-0" />}
          {(isWarn || toast.type === 'error') && <AlertCircle size={18} className="shrink-0" />}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}
      {treeLoading ? (
        <div className="h-full flex items-center justify-center text-slate-500 text-sm">加载目录中...</div>
      ) : !showWorkbook ? (
        <div className="h-full flex items-center justify-center text-slate-500 text-sm">加载文件内容中...</div>
      ) : (
        <Workbook
          key={String(activeFileId)}
          ref={workbookRef}
          data={activeFile.content ?? EMPTY_WORKBOOK}
          onChange={onWorkbookChange}
          lang="zh"
          row={12}
          column={20}
          showToolbar={true}
          showFormulaBar={true}
          showSheetTabs={true}
          customToolbarItems={customToolbarItems}
        />
      )}
    </div>
  );
}
