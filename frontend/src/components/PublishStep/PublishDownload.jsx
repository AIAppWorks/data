import PublishPanel from './PublishPanel';

export default function PublishDownload({ onDownload, disabled }) {
  return (
    <PublishPanel title="下载图片">
      <button
        type="button"
        onClick={onDownload}
        disabled={disabled}
        className="w-full px-4 py-2 bg-primary-500 text-white text-sm font-medium
          hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed
          transition-colors"
      >
        下载 PNG 图片
      </button>
    </PublishPanel>
  );
}
