export default function ChartLayout({ showLegend, showDataLabels, animationEnabled, legendPosition, onLegendToggle, onDataLabelsToggle, onAnimationToggle, onLegendPositionChange }) {
  return (
    <div className="border border-gray-200 bg-white overflow-hidden">
      <div className="p-4 space-y-4">
        <div>
          <label className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">显示图例</span>
            <input
              type="checkbox"
              checked={showLegend}
              onChange={onLegendToggle}
              className="w-4 h-4 text-primary-600 focus:ring-2 focus:ring-primary-500"
            />
          </label>
        </div>

        <div>
          <label className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">显示数据标签</span>
            <input
              type="checkbox"
              checked={showDataLabels}
              onChange={onDataLabelsToggle}
              className="w-4 h-4 text-primary-600 focus:ring-2 focus:ring-primary-500"
            />
          </label>
        </div>

        <div>
          <label className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">启用动画</span>
            <input
              type="checkbox"
              checked={animationEnabled}
              onChange={onAnimationToggle}
              className="w-4 h-4 text-primary-600 focus:ring-2 focus:ring-primary-500"
            />
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">图例位置</label>
          <select
            value={legendPosition}
            onChange={onLegendPositionChange}
            className="w-full px-3 py-2 border border-gray-300 text-sm
              focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="top">顶部</option>
            <option value="right">右侧</option>
            <option value="bottom">底部</option>
            <option value="left">左侧</option>
          </select>
        </div>
      </div>
    </div>
  );
}
