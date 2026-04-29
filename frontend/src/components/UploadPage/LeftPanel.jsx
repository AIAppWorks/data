import React, { useState, useCallback } from 'react';
import { ChevronRight } from 'lucide-react';
import FileTree from '../FileTree/FileTree';
import { log } from '../../utils/eventLog';

/**
 * 左侧面板：全局唯一文件树，四个 Step 共享。
 * 支持收起/展开，切换 Step 时保持挂载、不丢失状态。
 */
export default function LeftPanel({
  treeData,
  setTreeData,
  activeFileId,
  onSelectFile,
  treeLoading,
  onRequestCreateFile,
  onDeleteFile,
  onRenameFile,
  onAfterTreeChange,
  onToggleFolder,
}) {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <div className="w-10 flex-shrink-0 flex flex-col items-center py-2 border border-slate-200 rounded-xl bg-white shadow-sm ml-1">
        <button
          type="button"
          onClick={() => {
            log('tree_expand', {});
            setCollapsed(false);
          }}
          className="p-1.5 rounded hover:bg-slate-100 text-slate-500"
          title="展开文件树"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    );
  }

  return (
    <div className="w-48 flex-shrink-0 flex flex-col gap-1 h-full overflow-hidden">
      {treeLoading ? (
        <div className="h-full flex items-center justify-center text-slate-500 text-sm border border-slate-200 rounded-xl bg-white">
          加载目录中...
        </div>
      ) : (
        <FileTree
          className="flex-1 min-h-0"
          treeData={treeData}
          setTreeData={setTreeData}
          activeFileId={activeFileId}
          onToggleFolder={onToggleFolder}
          onSelectFile={onSelectFile}
          readOnly={false}
          onCollapseToggle={() => {
            log('tree_collapse', {});
            setCollapsed(true);
          }}
          onRequestCreateFile={onRequestCreateFile}
          onDeleteFile={onDeleteFile}
          onRenameFile={onRenameFile}
          onAfterTreeChange={onAfterTreeChange}
        />
      )}
    </div>
  );
}
