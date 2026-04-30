import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import DataPreparationStep from '../DataPreparationStep/DataPreparationStep';
import DataInsightStep from '../DataInsightStep/DataInsightStep';
import VisualizeStep from '../VisualizeStep/VisualizeStep';
import PublishStep from '../PublishStep/PublishStep';
import MarketingStep from '../MarketingStep/MarketingStep';
import { openLoginModal, isGuestToken } from '../../hooks/useAuth';

import LeftPanel from './LeftPanel';
import { barBasic, barLabelRotation } from '../../utils/BarOption';
import {
  initUserAndTree,
  syncTreeToBackend,
  createFileOnBackend,
  deleteFileOnBackend,
  renameFileOnBackend,
} from '../../utils/fileTreeApi';
import { log } from '../../utils/eventLog';

const EMPTY_SHEET = [{ name: 'Sheet1', id: '0', celldata: [], status: 1 }];

function hasChildren(n) {
  return n && (n.type === 'folder' || n.type === 'database');
}

function getNodeInTree(nodes, id) {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (hasChildren(n) && n.children?.length) {
      const found = getNodeInTree(n.children, id);
      if (found) return found;
    }
  }
  return null;
}

/** 仅返回第一个 type === 'file' 的节点 id（不含 table） */
function getFirstFileId(nodes) {
  for (const n of nodes) {
    if (n.type === 'file') return n.id;
    if (hasChildren(n) && n.children?.length) {
      const id = getFirstFileId(n.children);
      if (id) return id;
    }
  }
  return null;
}

function getContentByFileId(treeData, fileId) {
  const node = getNodeInTree(treeData, fileId);
  if ((node?.type === 'file' || node?.type === 'table') && node.content) return node.content;
  return EMPTY_SHEET;
}

function getSchemaByFileId(treeData, fileId) {
  const node = getNodeInTree(treeData, fileId);
  if ((node?.type === 'file' || node?.type === 'table') && Array.isArray(node.schema) && node.schema.length > 0) return node.schema;
  return null;
}

/**
 * 上传页：唯一数据中心。
 * - 左侧：全局共享文件树（LeftPanel），只渲染一份，切换 Step 不卸载。
 * - 右侧：四个 Step 常驻挂载，仅通过 display 切换显隐，保留各自内部状态。
 */
export default function UploadPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const currentStep = Number(searchParams.get('step')) || 1;

  const [treeData, setTreeData] = useState([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [activeFileId, setActiveFileId] = useState(null);
  const [dataFromStep1, setDataFromStep1] = useState(null);


  useEffect(() => {
    initUserAndTree()
      .then((tree) => {
        setTreeData(tree);
        const first = getFirstFileId(tree);
        setActiveFileId(first);
      })
      .catch(() => setTreeData([]))
      .finally(() => setTreeLoading(false));
  }, []);

  const firstFileId = useMemo(() => getFirstFileId(treeData), [treeData]);
  useEffect(() => {
    if (!firstFileId) return;
    if (getNodeInTree(treeData, activeFileId) == null) setActiveFileId(firstFileId);
  }, [treeData, firstFileId, activeFileId]);

  const handleDataChange = useCallback((newData) => {
    setDataFromStep1(newData);
  }, []);

  const handleRequestCreateFile = useCallback((parentId, index, name, content) => {
    return createFileOnBackend(name, content);
  }, []);

  /** 树变更（新建/重命名/移动/删除）后同步到后端，使 file_tree 持久化 */
  const handleAfterTreeChange = useCallback((nextTree) => {
    syncTreeToBackend(nextTree).catch((err) => {
      console.error('同步文件树失败', err);
    });
  }, []);

  const toggleFolder = useCallback((id) => {
    log('folder_toggle', { folder_id: id });
    setTreeData((prev) => {
      const update = (nodes) =>
        nodes.map((node) => {
          if (node.id === id) return { ...node, isOpen: !node.isOpen };
          if (node.children) return { ...node, children: update(node.children) };
          return node;
        });
      return update(prev);
    });
  }, []);

  const data = useMemo(() => {
    if (currentStep === 1) return dataFromStep1 ?? getContentByFileId(treeData, activeFileId);
    return getContentByFileId(treeData, activeFileId);
  }, [currentStep, dataFromStep1, treeData, activeFileId]);

  const schema = useMemo(() => getSchemaByFileId(treeData, activeFileId), [treeData, activeFileId]);

  const { rows, parsedColumns } = useMemo(() => {
    if (!Array.isArray(data)) return { rows: [], parsedColumns: [] };
    const firstSheet = data[0];
    if (!firstSheet) return { rows: [], parsedColumns: [] };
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
    if (allRows.length === 0) return { rows: [], parsedColumns: [] };
    const headers = allRows[0] || [];
    const bodyRows = allRows.slice(1);
    const schemaByName = Array.isArray(schema) ? Object.fromEntries(schema.map((s) => [s.name, s.type])) : {};
    const cols = headers.map((h, index) => {
      const schemaType = schemaByName[h];
      const type = schemaType ?? undefined;
      return { name: h, index, type };
    });
    return { rows: bodyRows, parsedColumns: cols };
  }, [data, schema]);

  const stepPanelStyle = (step) => ({
    display: currentStep === step ? 'flex' : 'none',
    flex: 1,
    minHeight: 0,
    flexDirection: 'column',
  });

  return (
    <div className="h-full flex flex-col bg-gray-50 overflow-hidden">
      <main className="flex-1 flex flex-row overflow-hidden bg-slate-100/50 p-3 gap-1">
        <LeftPanel
          treeData={treeData}
          setTreeData={setTreeData}
          activeFileId={activeFileId}
          onSelectFile={(id) => {
            log('file_select', { file_id: id });
            setActiveFileId(id);
          }}
          treeLoading={treeLoading}
          onRequestCreateFile={handleRequestCreateFile}
          onDeleteFile={deleteFileOnBackend}
          onRenameFile={renameFileOnBackend}
          onAfterTreeChange={handleAfterTreeChange}
          onToggleFolder={toggleFolder}
        />

        <div className="flex-1 min-w-0 flex flex-col overflow-hidden border border-slate-200 rounded-xl shadow-sm bg-white">
          {treeData.length === 0 && !treeLoading ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="max-w-md text-center">
                <div className="mb-4">
                  <svg className="w-16 h-16 mx-auto text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <h2 className="text-lg font-medium text-slate-700 mb-2">
                  {isGuestToken() ? '欢迎体验 DataDeepInsight' : '暂无文件'}
                </h2>
                <p className="text-sm text-slate-500 mb-4">
                  {isGuestToken()
                    ? '您当前以游客身份浏览，登录后可上传文件、使用 AI 洞察分析和保存数据'
                    : '请上传 Excel 文件或新建文件开始分析'}
                </p>
                {isGuestToken() && (
                  <button
                    type="button"
                    onClick={() => openLoginModal()}
                    className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-all duration-150"
                  >
                    立即登录
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
          <div style={stepPanelStyle(1)} className="h-full overflow-hidden">
            <DataPreparationStep
              treeData={treeData}
              setTreeData={setTreeData}
              activeFileId={activeFileId}
              onDataChange={handleDataChange}
              treeLoading={treeLoading}
              visible={currentStep === 1}
            />
          </div>
          <div style={stepPanelStyle(2)} className="h-full overflow-hidden">
            <DataInsightStep
              rawData={data}
              fileId={activeFileId}
              isActive={currentStep === 2}
            />
          </div>
          <div style={stepPanelStyle(3)} className="h-full overflow-hidden">
                <VisualizeStep rawData={data} columns={parsedColumns} fileId={activeFileId} />
          </div>
          <div style={stepPanelStyle(4)} className="h-full overflow-hidden">
            <MarketingStep />
          </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
