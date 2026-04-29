/**
 * 字段编辑面板 - 左侧，选中列后显示
 */
export default function FieldEditorPanel({ column, onUpdate, onClose }) {
  if (!column) {
    return (
      <div className="p-4 text-center text-gray-500 text-sm h-full flex flex-col items-center justify-center min-h-[200px]">
        <p>点击表格列头选择要编辑的字段</p>
      </div>
    );
  }

  const { name, type, index } = column;
  console.log("FieldEditorPanel column: ", column)
  return (
    <div className="p-1 space-y-4 text-sm">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-gray-900">编辑列-{name}</h4>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">数据类型</label>
        <select
          value={type}
          onChange={(e) => onUpdate?.({ ...column, type: e.target.value })}
          className="w-full px-1 py-1 border border-gray-300 text-xs
            focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        >
          <option value="text">文本 (Text)</option>
          <option value="number">数字 (Number)</option>
          <option value="date">日期 (Date)</option>
        </select>
      </div>

        <div>
            <div className="font-medium">数值分布（直方图）</div>
            <div>最大值：119，最小值：90</div>
        </div>
      <p className="text-xs text-gray-500">列 {index + 1}</p>
    </div>
  );
}
