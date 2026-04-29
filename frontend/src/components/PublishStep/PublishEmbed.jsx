import PublishPanel from './PublishPanel';

export default function PublishEmbed({ iframeCode, responsiveIframeCode, onCopy }) {
  return (
    <PublishPanel title="嵌入代码">
      <div className="space-y-2">
        <div>
          <label className="block text-xs text-gray-600 mb-1">固定尺寸</label>
          <div className="relative">
            <textarea
              readOnly
              value={iframeCode}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 text-xs bg-gray-50 resize-none"
            />
            <button
              type="button"
              onClick={() => onCopy(iframeCode)}
              className="absolute top-2 right-2 px-2 py-1 bg-gray-200 hover:bg-gray-300 text-xs text-gray-700"
            >
              复制
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">响应式</label>
          <div className="relative">
            <textarea
              readOnly
              value={responsiveIframeCode}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 text-xs bg-gray-50 resize-none"
            />
            <button
              type="button"
              onClick={() => onCopy(responsiveIframeCode)}
              className="absolute top-2 right-2 px-2 py-1 bg-gray-200 hover:bg-gray-300 text-xs text-gray-700"
            >
              复制
            </button>
          </div>
        </div>
      </div>
    </PublishPanel>
  );
}
