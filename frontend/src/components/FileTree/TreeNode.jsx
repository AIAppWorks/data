import React, { useState, useContext } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  FileSpreadsheet,
  Folder,
  Pencil,
  Plus,
  Table2,
  Trash2,
} from 'lucide-react';
import { FileTreeActionsContext, FileTreeReadOnlyContext } from './FileTreeContext';

/**
 * 文件树节点渲染器，供 react-arborist Tree 作为 children 使用。
 * 支持折叠/展开、选中、内联重命名、新建/删除/重命名按钮。
 */
export default function TreeNode({ node, style, dragHandle, tree }) {
  const data = node.data || {};
  const isFolder = data.type === 'folder';
  const isDatabase = data.type === 'database';
  const isTable = data.type === 'table';
  const isFile = data.type === 'file';
  const hasChildren = isFolder || isDatabase;
  const isSelected = node.isSelected;
  const isEditing = node.isEditing;
  const [hover, setHover] = useState(false);
  const actions = useContext(FileTreeActionsContext);
  const readOnly = useContext(FileTreeReadOnlyContext);

  const handleSubmit = (e) => {
    e.preventDefault();

    // 核心逻辑：判断事件源是 Form 还是 Input
    // 如果触发源是 input，直接拿值；如果是 form，则查询 input
    const input = e.target.tagName === 'INPUT' ? e.target : e.target.querySelector('input');
    const name = input?.value?.trim();

    // 加上日志看看是否正确捕获了值
    console.log("捕获到的名称:", name);

    if (name && name !== node.data.name) {
      node.submit(name); // 这会触发 Tree 的 onRename
    } else {
      node.reset(); // 名字没变或为空，重置编辑状态
    }
  };

  return (
    <div
      ref={dragHandle}
      style={style}
      className={`
        flex items-center gap-1 min-h-[26px] h-full px-1.5 rounded cursor-pointer select-none
        transition-colors border border-transparent box-border
        ${isSelected ? 'bg-indigo-50 text-indigo-700 border-indigo-100' : 'hover:bg-slate-50 text-slate-700'}
      `}
      onClick={(e) => {
        if (!isEditing) node.handleClick(e);
      }}
      onDoubleClick={(e) => {
        if (!isEditing && !isTable && actions.onOpenEditModal) {
          e.preventDefault();
          actions.onOpenEditModal({ id: node.id, type: data.type, name: data.name, connectionInfo: data.connectionInfo, dbType: data.dbType });
        }
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {hasChildren ? (
        <button
          type="button"
          className="shrink-0 p-0.5 -m-0.5 rounded hover:bg-slate-200/80 flex items-center justify-center"
          onClick={(e) => {
            e.stopPropagation();
            node.toggle();
          }}
          aria-label={node.isOpen ? '折叠' : '展开'}
        >
          {node.isOpen ? <ChevronDown size={12} className="text-slate-500" /> : <ChevronRight size={12} className="text-slate-500" />}
        </button>
      ) : (
        <div className="w-3 shrink-0" />
      )}

      {isFolder && (
        <Folder size={12} className={`shrink-0 ${node.isOpen ? 'text-amber-500 fill-amber-500' : 'text-amber-500'}`} />
      )}
      {isDatabase && (
        <Database size={12} className={`shrink-0 ${node.isOpen ? 'text-violet-500 fill-violet-500' : 'text-violet-500'}`} />
      )}
      {isFile && (
        <FileSpreadsheet size={12} className={`shrink-0 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
      )}
      {isTable && (
        <Table2 size={12} className={`shrink-0 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
      )}

      {isEditing ? (
        <form onSubmit={handleSubmit} className="flex-1 min-w-0 flex items-center" onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            defaultValue={data.name}
            autoFocus
            onBlur={handleSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit(e);
              if (e.key === 'Escape') node.reset();
            }}
            className="w-full text-[14px] border border-indigo-300 rounded px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </form>
      ) : (
        <>
          <span className="text-[13px] truncate flex-1 min-w-0">{data.name}</span>
          {!readOnly && actions && hover && !isEditing && (
            <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
              {isFolder && actions.onOpenAddModal && (
                <button
                  type="button"
                  onClick={() => actions.onOpenAddModal(node.id, data.children?.length ?? 0)}
                  className="p-0.5 rounded hover:bg-slate-200 text-slate-500"
                  title="添加"
                >
                  <Plus size={11} />
                </button>
              )}
              {!isTable && actions.onOpenEditModal && (
                <button
                  type="button"
                  onClick={() => actions.onOpenEditModal({ id: node.id, type: data.type, name: data.name, connectionInfo: data.connectionInfo, dbType: data.dbType })}
                  className="p-0.5 rounded hover:bg-slate-200 text-slate-500"
                  title="编辑"
                >
                  <Pencil size={11} />
                </button>
              )}
              {!isTable && (
                <button
                  type="button"
                  onClick={() => actions.onDelete({ ids: [node.id] })}
                  className="p-0.5 rounded hover:bg-slate-200 text-slate-500 hover:text-red-600"
                  title="删除"
                >
                  <Trash2 size={11} />
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
