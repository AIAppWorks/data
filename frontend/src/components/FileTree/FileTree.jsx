import React, { useState, useCallback, useRef } from 'react';
import { Tree } from 'react-arborist';
import { ChevronLeft, Plus } from 'lucide-react';
import { FileTreeActionsContext, FileTreeReadOnlyContext } from './FileTreeContext';
import TreeNode from './TreeNode';
import AddDatabaseModal from './AddDatabaseModal';
import AddNodeModal from './AddNodeModal';
import EditNodeModal from './EditNodeModal';
import { log } from '../../utils/eventLog';
import * as api from '../../utils/api';
import { getDataSourceIdForNode } from '../../utils/fileTreeApi';

const EMPTY_SHEET = [{ name: 'Sheet1', id: '0', celldata: [], status: 1 }];

/** 有子节点的类型：文件夹、数据库 */
function hasChildren(node) {
  return node && (node.type === 'folder' || node.type === 'database');
}

// ---------- 树结构不可变操作 ----------
function getNodeById(nodes, id) {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (hasChildren(node) && node.children?.length) {
      const found = getNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

/** 获取某父节点下的直接子节点列表（parentId 为 null 时返回根节点列表） */
function getChildren(nodes, parentId) {
  if (parentId == null) return nodes;
  for (const node of nodes) {
    if (node.id === parentId) return node.children ?? [];
    if (hasChildren(node) && node.children?.length) {
      const found = getChildren(node.children, parentId);
      if (found) return found;
    }
  }
  return [];
}

/** 获取节点 id 的父节点 id，根节点返回 null，未找到返回 undefined */
function getParentId(nodes, id) {
  for (const node of nodes) {
    if (node.id === id) return null;
    if (hasChildren(node) && node.children?.length) {
      if (node.children.some((c) => c.id === id)) return node.id;
      const found = getParentId(node.children, id);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/** 从树中按顺序找第一个 type === 'file' 的节点 id（用于默认选中，不包含 table） */
function getFirstFileId(nodes) {
  if (!nodes?.length) return null;
  for (const node of nodes) {
    if (node.type === 'file') return node.id;
    if (hasChildren(node) && node.children?.length) {
      const id = getFirstFileId(node.children);
      if (id) return id;
    }
  }
  return null;
}

/** 同层级同类型名称唯一：在已有名称集合中生成唯一名，默认名后按 (1)、(2) 递增 */
function getUniqueName(defaultName, existingNames, hasExtension = false) {
  const existing = new Set(existingNames);
  if (!existing.has(defaultName)) return defaultName;
  if (hasExtension) {
    const lastDot = defaultName.lastIndexOf('.');
    const base = lastDot > 0 ? defaultName.slice(0, lastDot) : defaultName;
    const ext = lastDot > 0 ? defaultName.slice(lastDot) : '';
    for (let i = 1; i < 10000; i++) {
      const cand = `${base}(${i})${ext}`;
      if (!existing.has(cand)) return cand;
    }
  } else {
    for (let i = 1; i < 10000; i++) {
      const cand = `${defaultName}(${i})`;
      if (!existing.has(cand)) return cand;
    }
  }
  return `${defaultName}_${Date.now()}`;
}

function cloneNode(node) {
  if (node.type === 'file') return { ...node, content: node.content ? JSON.parse(JSON.stringify(node.content)) : EMPTY_SHEET };
  if (node.type === 'table') return { ...node };
  if (hasChildren(node)) return { ...node, children: (node.children || []).map(cloneNode) };
  return { ...node };
}

function getNodesById(nodes, ids) {
  const set = new Set(ids);
  const result = [];
  const collect = (list) => {
    for (const node of list) {
      if (set.has(node.id)) result.push(cloneNode(node));
      if (hasChildren(node) && node.children?.length) collect(node.children);
    }
  };
  collect(nodes);
  return result;
}

function removeById(nodes, ids) {
  const set = new Set(ids);
  return nodes
    .filter((n) => !set.has(n.id))
    .map((node) => {
      if (hasChildren(node) && node.children?.length) {
        return { ...node, children: removeById(node.children, ids) };
      }
      return node;
    });
}

function insertAt(nodes, parentId, index, newNodes) {
  if (parentId == null) {
    const left = nodes.slice(0, index);
    const right = nodes.slice(index);
    return [...left, ...newNodes, ...right];
  }
  return nodes.map((node) => {
    if (node.id !== parentId) {
      if (hasChildren(node) && node.children?.length) {
        return { ...node, children: insertAt(node.children, parentId, index, newNodes) };
      }
      return node;
    }
    const children = node.children || [];
    const left = children.slice(0, index);
    const right = children.slice(index);
    return { ...node, children: [...left, ...newNodes, ...right] };
  });
}

/** 将某节点的 children 替换为 newChildren，返回新树（不变更 isOpen） */
function replaceNodeChildren(nodes, nodeId, newChildren) {
  return nodes.map((node) => {
    if (node.id === nodeId) return { ...node, children: newChildren };
    if (hasChildren(node) && node.children?.length) {
      return { ...node, children: replaceNodeChildren(node.children, nodeId, newChildren) };
    }
    return node;
  });
}

/**
 * 前端 API：重命名节点（immutable），返回新树数据。
 * 文件/文件夹均适用；调用方需将返回值设回树状态并调用 onAfterTreeChange(nextTree) 持久化。
 */
function renameNode(nodes, id, name) {
  return nodes.map((node) => {
    if (node.id === id) return { ...node, name };
    if (hasChildren(node) && node.children?.length) {
      return { ...node, children: renameNode(node.children, id, name) };
    }
    return node;
  });
}

function moveNodes(data, dragIds, parentId, index) {
  const toMove = getNodesById(data, dragIds);
  if (toMove.length === 0) return data;
  let next = removeById(data, dragIds);
  next = insertAt(next, parentId, index, toMove);
  return next;
}

export default function FileTree({
  treeData,
  setTreeData,
  activeFileId,
  onToggleFolder,
  onSelectFile,
  readOnly = false,
  onCollapseToggle,
  onRequestCreateFile,
  onDeleteFile,
  onAfterTreeChange,
  title = '我的数据',
  className = '',
}) {
  const data = treeData || [];
  const setData = setTreeData || (() => {});
  const [selectedIds, setSelectedIds] = useState(new Set());
  const treeRef = useRef(null);
  const [addDatabaseModalOpen, setAddDatabaseModalOpen] = useState(false);
  const [addDatabasePending, setAddDatabasePending] = useState(null);
  const [addNodeModalOpen, setAddNodeModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState(null);

  const firstFileId = getFirstFileId(data);
  const currentActiveId = activeFileId ?? firstFileId;

  const childrenAccessor = useCallback((d) => (hasChildren(d) ? (d.children ?? []) : null), []);

  const handleCreate = useCallback(
    ({ parentId, index, type, name: customName }) => {
      const isFolder = type === 'internal';
      const isDatabase = type === 'database';
      const isTable = type === 'table';
      const siblings = getChildren(data, parentId ?? null);

      if (isDatabase) {
        const existingNames = siblings.filter((n) => n.type === 'database').map((n) => n.name);
        const defaultName = getUniqueName('新建数据库', existingNames, false);
        setAddDatabasePending({ parentId: parentId ?? null, index: index ?? data.length, defaultName });
        setAddDatabaseModalOpen(true);
        return;
      }

      if (isTable) {
        const existingNames = siblings.filter((n) => n.type === 'table').map((n) => n.name);
        const name = getUniqueName('新建表', existingNames, false);
        const id = `table-${Date.now()}`;
        log('table_create', { table_id: id, name, parent_id: parentId ?? null });
        setData((prev) => {
          const next = insertAt(prev, parentId ?? null, index ?? 0, [
            { id, name, type: 'table' },
          ]);
          onAfterTreeChange?.(next);
          return next;
        });
        onSelectFile?.(id);
        return;
      }

      const sameType = isFolder ? 'folder' : 'file';
      const existingNames = siblings.filter((n) => n.type === sameType).map((n) => n.name);
      const name = isFolder
        ? getUniqueName(customName ?? '新建文件夹', existingNames, false)
        : getUniqueName('新建表格.xlsx', existingNames, true);

      if (!isFolder && onRequestCreateFile) {
        onRequestCreateFile(parentId, index, name).then((fileId) => {
          log('file_create', { file_id: fileId, name, parent_id: parentId ?? null });
          setData((prev) => {
            const next = insertAt(prev, parentId ?? null, index, [
              { id: fileId, name, type: 'file', content: EMPTY_SHEET },
            ]);
            onAfterTreeChange?.(next);
            return next;
          });
          onSelectFile?.(fileId);
        }).catch(() => {});
        return;
      }
      const id = `node-${Date.now()}`;
      log('folder_create', { folder_id: id, name, parent_id: parentId ?? null });
      const newNode = isFolder
        ? { id, name, type: 'folder', isOpen: true, children: [] }
        : { id, name, type: 'file', content: EMPTY_SHEET };
      setData((prev) => {
        const next = insertAt(prev, parentId ?? null, index, [newNode]);
        onAfterTreeChange?.(next);
        return next;
      });
      if (!isFolder && onSelectFile) onSelectFile(id);
    },
    [setData, data, onSelectFile, onRequestCreateFile, onAfterTreeChange]
  );

  /**
   * 节点重命名（文件/文件夹）：校验同级同类型唯一性 → 更新本地树 → onAfterTreeChange(next) 触发 syncTreeToBackend 整体持久化。
   */
  const handleRename = useCallback(
    ({ id, name }) => {
      const node = getNodeById(data, id);
      const baseName = (name && name.trim()) || node?.name || '';
      if (!baseName) return;
      const parentId = getParentId(data, id);
      const siblings = parentId !== undefined ? getChildren(data, parentId) : data;
      const siblingNames = siblings.filter((n) => n.id !== id && n.type === node?.type).map((n) => n.name);
      const hasExtension = node?.type === 'file' && baseName.includes('.');
      const finalName = getUniqueName(baseName, siblingNames, hasExtension);
      const logType = node?.type === 'folder' ? 'folder_rename' : node?.type === 'database' ? 'database_rename' : node?.type === 'table' ? 'table_rename' : 'file_rename';
      log(logType, { id, name: finalName });
      setData((prev) => {
        const next = renameNode(prev, id, finalName);
        onAfterTreeChange?.(next);
        return next;
      });
    },
    [setData, data, onAfterTreeChange]
  );

  const handleMove = useCallback(
    ({ dragIds, parentId, index }) => {
      setData((prev) => {
        const next = moveNodes(prev, dragIds, parentId ?? null, index);
        onAfterTreeChange?.(next);
        return next;
      });
    },
    [setData, onAfterTreeChange]
  );

  const handleDelete = useCallback(
    ({ ids }) => {
      const tableIds = ids.filter((id) => getDataSourceIdForNode(data, id) != null);
      if (tableIds.length > 0) {
        alert('数据库下的表不支持删除');
        return;
      }
      ids.forEach((id) => {
        const node = getNodeById(data, id);
        const logType = node?.type === 'folder' ? 'folder_delete' : node?.type === 'database' ? 'database_delete' : node?.type === 'table' ? 'table_delete' : 'file_delete';
        log(logType, { id });
        if (node?.type === 'file') onDeleteFile?.(id);
      });
      setData((prev) => {
        const next = removeById(prev, ids);
        if (activeFileId && ids.includes(activeFileId) && onSelectFile) {
          const firstId = getFirstFileId(next);
          if (firstId) setTimeout(() => onSelectFile(firstId), 0);
        }
        onAfterTreeChange?.(next);
        return next;
      });
      setSelectedIds((s) => {
        const next = new Set(s);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    },
    [setData, data, activeFileId, onSelectFile, onDeleteFile, onAfterTreeChange]
  );

  const handleActivate = useCallback(
    async (node) => {
      if ((node.data?.type === 'file' || node.data?.type === 'table') && onSelectFile) onSelectFile(node.id);
      if (node.data?.type === 'folder' && onToggleFolder) {
        onToggleFolder(node.id);
        return;
      }
      if (node.data?.type === 'database') {
        const dbType = node.data?.dbType || 'mysql';
        const dataSourceId = node.data?.dataSourceId ?? node.data?.data_source_id;
        const children = node.data?.children;
        const needLoadTables =
          dbType === 'mysql' &&
          dataSourceId != null &&
          (!children || children.length === 0);
        if (needLoadTables) {
          try {
            const tables = await api.getDataSourceTables(dataSourceId);
            const tableNodes = tables.map((t) => ({
              id: t.id,
              name: t.name,
              type: 'table',
            }));
            setData((prev) => replaceNodeChildren(prev, node.id, tableNodes));
          } catch (err) {
            console.error('获取表列表失败', err);
            alert(err?.message || '获取表列表失败，请稍后重试');
            return;
          }
        }
        if (onToggleFolder) onToggleFolder(node.id);
      }
    },
    [onSelectFile, onToggleFolder, setData]
  );

  const handleSelect = useCallback((nodes) => {
    setSelectedIds(new Set(nodes.map((n) => n.id)));
  }, []);

  const openAddNodeModal = useCallback((parentId = null, index) => {
    setAddDatabasePending({
      parentId: parentId ?? null,
      index: index ?? data.length,
      defaultName: '新建数据库',
    });
    setAddNodeModalOpen(true);
  }, [data.length]);

  const handleAddNodeFile = useCallback((name, content) => {
    if (!addDatabasePending || !onRequestCreateFile) return;
    const { parentId, index } = addDatabasePending;
    const siblings = getChildren(data, parentId ?? null);
    const existingNames = siblings.filter((n) => n.type === 'file').map((n) => n.name);
    const baseName = (name && name.trim()) || '新建表格.xlsx';
    const finalName = getUniqueName(baseName, existingNames, baseName.includes('.'));
    onRequestCreateFile(parentId, index, finalName, content)
      .then((fileId) => {
        const insertedContent = content && Array.isArray(content) ? content : EMPTY_SHEET;
        setData((prev) => {
          const next = insertAt(prev, parentId ?? null, index ?? data.length, [
            { id: fileId, name: finalName, type: 'file', content: insertedContent },
          ]);
          onAfterTreeChange?.(next);
          return next;
        });
        onSelectFile?.(fileId);
        setAddNodeModalOpen(false);
        setAddDatabasePending(null);
      })
      .catch((err) => {
        console.error('创建文件失败', err);
        alert(err?.message || '创建文件失败');
      });
  }, [addDatabasePending, onRequestCreateFile, setData, data.length, onAfterTreeChange, onSelectFile]);

  const handleAddNodeFolder = useCallback(
    (folderName) => {
      if (!addDatabasePending) return;
      const { parentId, index } = addDatabasePending;
      handleCreate({ parentId: parentId ?? undefined, index: index ?? data.length, type: 'internal', name: folderName });
    },
    [addDatabasePending, handleCreate, data.length]
  );

  const handleAddDatabaseSubmit = useCallback(
    async (formData) => {
      if (!addDatabasePending) return;
      const { parentId, index } = addDatabasePending;
      const connectionInfo = {
        name: formData.name,
        host: formData.host,
        port: formData.port ?? (formData.dbType === 'mysql' ? 3306 : 5432),
        dbname: formData.dbname,
        user: formData.user,
        password: formData.password ?? '',
      };
      const dbType = formData.dbType || 'mysql';
      let dataSourceId;
      try {
        dataSourceId = await api.createDataSource(dbType, JSON.stringify(connectionInfo));
      } catch (err) {
        console.error('添加数据源失败', err);
        alert(err?.message || '添加数据源失败，请稍后重试');
        return;
      }
      const id = `db-${Date.now()}`;
      log('database_create', { database_id: id, data_source_id: dataSourceId, name: formData.name, parent_id: parentId });
      setData((prev) => {
        const next = insertAt(prev, parentId, index, [
          {
            id,
            name: formData.name,
            type: 'database',
            dbType: dbType,
            dataSourceId: dataSourceId,
            connectionInfo,
            isOpen: true,
            children: [],
          },
        ]);
        onAfterTreeChange?.(next);
        return next;
      });
      setAddDatabaseModalOpen(false);
      setAddNodeModalOpen(false);
      setAddDatabasePending(null);
    },
    [addDatabasePending, setData, onAfterTreeChange]
  );

  const handleAddNodeDatabase = useCallback(
    (formData) => {
      handleAddDatabaseSubmit(formData);
    },
    [handleAddDatabaseSubmit]
  );

  const openEditModal = useCallback((nodeData) => {
    setEditingNode(nodeData);
    if (nodeData?.type === 'database') {
      setAddDatabaseModalOpen(true);
    }
  }, []);

  const handleEditNodeSubmit = useCallback(
    (name) => {
      if (!editingNode) return;
      handleRename({ id: editingNode.id, name });
      setEditingNode(null);
    },
    [editingNode, handleRename]
  );

  const handleEditDatabaseSubmit = useCallback(
    (formData) => {
      if (!editingNode || editingNode.type !== 'database') return;
      const connectionInfo = {
        host: formData.host,
        port: formData.port ?? (formData.dbType === 'mysql' ? 3306 : 5432),
        dbname: formData.dbname,
        user: formData.user,
        password: formData.password ?? '',
      };
      const name = formData.name.trim() || editingNode.name;
      const dbType = formData.dbType || 'mysql';
      function updateNodeInTree(nodes, id) {
        return nodes.map((n) => {
          if (n.id === id) return { ...n, name, dbType, connectionInfo };
          if (hasChildren(n) && n.children?.length) return { ...n, children: updateNodeInTree(n.children, id) };
          return n;
        });
      }
      setData((prev) => {
        const next = updateNodeInTree(prev, editingNode.id);
        onAfterTreeChange?.(next);
        return next;
      });
      setEditingNode(null);
      setAddDatabaseModalOpen(false);
    },
    [editingNode, setData, onAfterTreeChange]
  );

  return (
    <div
      className={`flex flex-col shrink-0 border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between gap-1 px-2 py-1.5 border-b border-slate-100">
        {onCollapseToggle && (
          <button
            type="button"
            onClick={onCollapseToggle}
            className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-700 shrink-0"
            title="收起文件树"
          >
            <ChevronLeft size={14} />
          </button>
        )}
        <h2 className="text-xs font-semibold text-slate-600 shrink-0 truncate flex-1 min-w-0">{title}</h2>
        {!readOnly && (
          <button
            type="button"
            onClick={() => openAddNodeModal(null, data.length)}
            className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-700 shrink-0"
            title="添加"
          >
            <Plus size={16} />
          </button>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-hidden" style={{ minHeight: 160 }}>
        <FileTreeReadOnlyContext.Provider value={readOnly}>
          <FileTreeActionsContext.Provider value={{ onCreate: handleCreate, onDelete: handleDelete, onRename: handleRename, onOpenAddModal: openAddNodeModal, onOpenEditModal: openEditModal }}>
            <Tree
              ref={treeRef}
              data={data}
              childrenAccessor={childrenAccessor}
              selection={currentActiveId}
              onActivate={handleActivate}
              onSelect={handleSelect}
              onCreate={readOnly ? undefined : handleCreate}
              onRename={readOnly ? undefined : ({ name, node }) => handleRename({ id: node.id, name })}
              onMove={readOnly ? undefined : handleMove}
              onDelete={readOnly ? undefined : handleDelete}
              disableEdit={true}
              disableDrag={readOnly}
              disableDrop={readOnly}
              openByDefault={true}
              width="100%"
              height={280}
              indent={14}
              rowHeight={26}
              padding={6}
              className="file-tree"
              disableMultiSelection={false}
            >
              {TreeNode}
            </Tree>
          </FileTreeActionsContext.Provider>
        </FileTreeReadOnlyContext.Provider>
      </div>
      <AddDatabaseModal
        open={addDatabaseModalOpen || editingNode?.type === 'database'}
        onClose={() => { setAddDatabaseModalOpen(false); setAddDatabasePending(null); setEditingNode(null); }}
        onSubmit={editingNode?.type === 'database' ? handleEditDatabaseSubmit : handleAddDatabaseSubmit}
        defaultName={addDatabasePending?.defaultName ?? '新建数据库'}
        isEditMode={editingNode?.type === 'database'}
        initialValues={editingNode?.type === 'database' ? editingNode : undefined}
      />
      <EditNodeModal
        open={editingNode != null && (editingNode.type === 'folder' || editingNode.type === 'file')}
        onClose={() => setEditingNode(null)}
        onSubmit={handleEditNodeSubmit}
        title={editingNode?.type === 'folder' ? '编辑文件夹' : '编辑文件'}
        initialName={editingNode?.name ?? ''}
      />
      <AddNodeModal
        open={addNodeModalOpen}
        onClose={() => { setAddNodeModalOpen(false); setAddDatabasePending(null); }}
        onAddFile={handleAddNodeFile}
        onAddFolder={handleAddNodeFolder}
        onAddDatabase={handleAddNodeDatabase}
        showFileOption={addDatabasePending?.parentId != null}
        defaultFolderName="新建文件夹"
        defaultDatabaseName="新建数据库"
      />
    </div>
  );
}
