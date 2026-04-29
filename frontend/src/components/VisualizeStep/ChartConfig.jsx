import React from 'react';

/** schema 类型与轴映射：category→横轴，percent|amount|number→纵轴，id|rank|datetime→不展示 */
const X_AXIS_TYPES = ['category'];
const Y_AXIS_TYPES = ['percent', 'amount', 'number'];
const HIDDEN_TYPES = ['id', 'rank', 'datetime'];

function isXAxisType(type) {
  return X_AXIS_TYPES.includes(type);
}
function isYAxisType(type) {
  return Y_AXIS_TYPES.includes(type);
}
function isHiddenType(type) {
  return HIDDEN_TYPES.includes(type);
}

const Y_AGGREGATION_OPTIONS = [
  { value: 'sum', label: 'sum' },
  { value: 'max', label: 'max' },
  { value: 'min', label: 'min' },
  { value: 'avg', label: 'avg' },
];

export default function ChartConfig({
                                        columns,
                                        xAxis = [],
                                        onXAxis,
                                        yAxis = [],
                                        onYAxis,
                                        yAxisAggregationMap = {},
                                        onYAxisAggregationChange,
                                        xAxisLabel,
                                        yAxisLabel,
                                        onXAxisLabelChange,
                                        onYAxisLabelChange,
                                    }) {
    const inputBaseClass = `
    w-full px-3 py-2 text-[13px] leading-relaxed 
    rounded-none border border-gray-200 
    bg-white text-gray-800 placeholder:text-gray-400
    outline-none transition-all duration-200
    focus:border-green-600 focus:bg-gray-50/30
  `;

    // 横轴多选处理
    const handleXAxisChange = (colIndex) => {
        onXAxis?.(
            xAxis.includes(colIndex)
                ? xAxis.filter((i) => i !== colIndex)
                : [...xAxis, colIndex]
        );
    };

    // 纵轴多选：点击已选中项则取消选中，未选中则加入（支持完全取消选中）
    const handleYAxisChange = (colIndex) => {
        const isSelected = yAxis.includes(colIndex);
        const nextYAxis = isSelected
            ? yAxis.filter((id) => id !== colIndex)
            : [...new Set([...yAxis, colIndex])];
        onYAxis(nextYAxis);
    };

    return (
        <div className="flex flex-col">
            <div className="space-y-4">
                {/* 横轴：仅展示 schema 类型为 category 的列 */}
                <div>
                    <h3 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">维度</h3>
                    <div className="space-y-1.5 max-h-40 overflow-auto">
                        {columns.length === 0 && (
                            <div className="text-xs text-gray-400">暂无列数据</div>
                        )}
                        <div className="grid grid-cols-3 gap-1.5">
                            {columns
                                .filter((col) => !isHiddenType(col.type) && (isXAxisType(col.type) || col.type === 'string'))
                                .map((col) => (
                                    <label
                                        key={col.index}
                                        className="flex items-center gap-1.5 cursor-pointer text-[11px]"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={xAxis.includes(col.index)}
                                            onChange={() => handleXAxisChange(col.index)}
                                            className="h-3 w-3 text-primary-600 border-gray-300"
                                        />
                                        <span className="text-gray-700">{col.name}  {isHiddenType(col.type)}</span>
                                    </label>
                                ))}
                        </div>
                    </div>
                </div>

                {/* 纵轴：仅展示 schema 类型为 percent、amount、number 的列，每个指标单独选聚合方式 */}
                <div>
                    <h3 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">指标</h3>
                    <div className="space-y-1.5 max-h-40 overflow-auto">
                        {columns.length === 0 && (
                            <div className="text-xs text-gray-400">暂无列数据</div>
                        )}
                        <div className="flex flex-col gap-1.5">
                            {columns
                                .filter((col) => !isHiddenType(col.type) && (isYAxisType(col.type) || col.type === 'number'))
                                .map((col) => (
                                    <div
                                        key={col.index}
                                        className="flex items-center gap-1.5 text-[11px] flex-wrap"
                                    >
                                        <label className="flex items-center gap-1 cursor-pointer shrink-0">
                                            <input
                                                type="checkbox"
                                                checked={yAxis.includes(col.index)}
                                                onChange={() => handleYAxisChange(col.index)}
                                                className="h-3 w-3 text-primary-600 border-gray-300"
                                            />
                                            <span className="text-gray-700">{col.name}</span>
                                        </label>
                                        <select
                                            value={yAxisAggregationMap[col.index] ?? 'max'}
                                            onChange={(e) => onYAxisAggregationChange?.(col.index, e.target.value)}
                                            onClick={(e) => e.stopPropagation()}
                                            disabled={!yAxis.includes(col.index)}
                                            className={`px-1 py-0.5 text-[10px] border rounded h-4 w-[56px] shrink-0 focus:outline-none ${
                                                yAxis.includes(col.index)
                                                    ? 'border-gray-200 bg-white text-gray-700 focus:border-green-600'
                                                    : 'border-gray-100 bg-gray-100 text-gray-400 cursor-not-allowed'
                                            }`}
                                        >
                                            {(col.type === 'percent'
                                                ? Y_AGGREGATION_OPTIONS.filter(opt => opt.value === 'max' || opt.value === 'min')
                                                : Y_AGGREGATION_OPTIONS
                                            ).map((opt) => (
                                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                ))}
                        </div>
                    </div>
                </div>

                {/* X 轴标签 */}
                {/* <div>

                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">X 轴标签</h3>
                    <input
                        type="text"
                        value={xAxisLabel}
                        onChange={(e) => onXAxisLabelChange(e.target.value)}
                        placeholder="输入 X 轴标签"
                        className={`${inputBaseClass} h-6`}
                    />
                </div> */}

                {/* Y 轴标签 */}
                {/* <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Y 轴标签</h3>
                    <input
                        type="text"
                        value={yAxisLabel}
                        onChange={(e) => onYAxisLabelChange(e.target.value)}
                        placeholder="输入 Y 轴标签"
                        className={`${inputBaseClass} h-6`}
                    />
                </div> */}

            </div>
        </div>
    );
}