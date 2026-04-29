import { useMemo, useState, useCallback } from 'react';
import { parseData } from '../../utils/parseData';
import DataTable from './DataTable';
import FieldEditorPanel from './FieldEditorPanel';

/**
 * 第二步：检查与描述
 * 左侧：选中字段的编辑面板
 * 右侧：数据表格（可点击列头选中）
 */
export default function DescribeStep({ rawData }) {
  const { headers, rows, columns: initialColumns } = useMemo(
    () => parseData(rawData),
    [rawData]
  );

  const [columns, setColumns] = useState(initialColumns);
  const [selectedColumnIndex, setSelectedColumnIndex] = useState(null);

  const selectedColumn = selectedColumnIndex != null ? columns[selectedColumnIndex] : null;

  const handleUpdateColumn = useCallback(
    (updated) => {
      if (updated == null) return;
      setColumns((prev) => {
        const next = [...prev];
        next[updated.index] = { ...next[updated.index], ...updated };
        return next;
      });
    },
    []
  );

  const handleClosePanel = useCallback(() => setSelectedColumnIndex(null), []);

  return (
    <div className="flex gap-4 min-h-[420px]">
      {/* 左侧：编辑面板 */}
      <aside className="w-64 flex-shrink-0 border border-gray-200 bg-white overflow-hidden">
        <div className="border-b border-gray-200 bg-gray-50 px-4 py-2">
          <h3 className="text-sm font-medium text-gray-700">字段设置</h3>
        </div>
        <FieldEditorPanel
          column={selectedColumn}
          onUpdate={handleUpdateColumn}
          onClose={handleClosePanel}
        />
      </aside>

      {/* 右侧：数据表格 */}
      <div className="flex-1 min-w-0">
        <div className="mb-2">
          <h3 className="text-sm font-medium text-gray-700">数据预览</h3>
          <p className="text-xs text-gray-500">点击列头选择并编辑该列</p>
        </div>
        <DataTable
          headers={headers}
          rows={rows}
          columns={columns}
          selectedColumnIndex={selectedColumnIndex}
          onSelectColumn={setSelectedColumnIndex}
        />
      </div>
    </div>
  );
}
