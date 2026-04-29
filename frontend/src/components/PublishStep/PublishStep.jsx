import { useState, useRef } from 'react';
import { toPng, toSvg } from 'html-to-image';
import ChartPreview from '../VisualizeStep/ChartPreview';

export default function PublishStep({option, meta}) {
  let width = 400;
  let height = 400;
  const chartRef = useRef(null);
  const [isPublished, setIsPublished] = useState(false);
  const [copyStatus, setCopyStatus] = useState(''); // 用于反馈“已复制”

  // 模拟发布生成的链接（实际开发中这里应为 API 返回的 ID）
  const shareUrl = `${window.location.origin}/view/chart_${Date.now()}`;
  const iframeCode = `<iframe src="${shareUrl}" width="100%" height="600" frameborder="0"></iframe>`;

  const handlePublish = () => {
    // 这里可以加入 API 调用逻辑
    setIsPublished(true);
  };

  const copyToClipboard = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(type);
      setTimeout(() => setCopyStatus(''), 2000); // 2秒后清除状态
    } catch (err) {
      console.error('复制失败', err);
    }
  };

  const handleExport = async (format) => {
    if (!chartRef.current) return;
    try {
      const options = { backgroundColor: '#ffffff', pixelRatio: 2 };
      let dataUrl = format === 'svg' ? await toSvg(chartRef.current) : await toPng(chartRef.current, options);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `chart-${Date.now()}.${format === 'pdf' ? 'png' : format}`;
      a.click();
    } catch (err) {
      console.error('导出失败', err);
    }
  };

  return (
      <div className="flex gap-0 min-h-screen">
        {/* 2. 左侧控制栏 */}
        <div className="w-[320px] flex-shrink-0 bg-white overflow-y-auto h-screen sticky top-0 mr-3 ">

          {/* 发布模块 */}
          <section className="p-1 border-b border-gray-100">
            <h3 className="text-xs font-bold text-gray-500 tracking-wide mb-3 block">发布与共享</h3>

            {!isPublished ? (
                <button
                    onClick={handlePublish}
                    className="w-full h-10 bg-green-600 hover:bg-green-700 text-white font-bold text-[13px] transition-colors rounded-none"
                >
                  生成发布链接
                </button>
            ) : (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="p-3 bg-green-50 border border-green-100 text-green-700 text-[11px] font-medium">
                    ✨ 图表已成功发布
                  </div>

                  {/* 分享链接 */}
                  <div>
                    <label className="text-[11px] text-gray-400 font-bold uppercase mb-1 block">公开链接</label>
                    <div className="flex">
                      <input
                          readOnly
                          value={shareUrl}
                          className="flex-1 min-w-0 px-2 py-1.5 bg-gray-50 border border-gray-200 text-[11px] text-gray-600 outline-none"
                      />
                      <button
                          onClick={() => copyToClipboard(shareUrl, 'link')}
                          className="px-3 bg-gray-800 text-white text-[11px] hover:bg-black transition-colors"
                      >
                        {copyStatus === 'link' ? '已复制' : '复制'}
                      </button>
                    </div>
                  </div>

                  {/* 嵌入代码 */}
                  <div>
                    <label className="text-[11px] text-gray-400 font-bold uppercase mb-1 block">嵌入代码 (iFrame)</label>
                    <textarea
                        readOnly
                        value={iframeCode}
                        rows={3}
                        className="w-full px-2 py-1.5 bg-gray-50 border border-gray-200 text-[10px] text-gray-500 font-mono resize-none outline-none"
                    />
                    <button
                        onClick={() => copyToClipboard(iframeCode, 'code')}
                        className="mt-1 w-full py-1.5 border border-gray-800 text-gray-800 text-[11px] font-bold hover:bg-gray-50 transition-colors"
                    >
                      {copyStatus === 'code' ? '√ 复制嵌入代码' : '复制嵌入代码'}
                    </button>
                  </div>
                </div>
            )}

            <p className="mt-3 text-[10px] text-gray-400 leading-relaxed text-center italic">
              发布后将获得永久访问链接与嵌入代码
            </p>
          </section>

          {/* 导出模块 */}
          <section className="p-1">
            <h3 className="text-xs font-bold text-gray-500 tracking-wide mb-3 block">导出静态文件</h3>
            <div className="flex flex-col gap-2">
              {[
                { id: 'png', label: '下载 PNG 图片', sub: '适合 PPT 和 Word' },
                { id: 'svg', label: '下载 SVG 矢量图', sub: '适合专业设计印刷' },
                { id: 'pdf', label: '保存为 PDF', sub: '标准的文档格式' }
              ].map(item => (
                  <button
                      key={item.id}
                      onClick={() => handleExport(item.id)}
                      className="group p-3 border border-gray-200 bg-white hover:border-green-600 hover:bg-green-50/50 text-left transition-all"
                  >
                    <div className="text-[13px] font-bold text-gray-700 group-hover:text-green-700 uppercase">{item.id} 格式</div>
                    <div className="text-[10px] text-gray-400 mt-0.5">{item.sub}</div>
                  </button>
              ))}
            </div>
          </section>
        </div>

        {/* 3. 右侧预览区 */}
        <div className="flex-1 flex justify-center items-start overflow-auto">
          <div className="bg-white border border-gray-200" style={{ width: '100%' }}>
            <div className="border-b border-gray-100 px-4 py-2 bg-gray-50 flex justify-between items-center text-[11px] text-gray-500 uppercase tracking-widest font-medium">
              <span>最终效果预览 (导出模式)</span>
              <div className="flex gap-4">
                <span>分辨率: {width} × {height} px</span>
              </div>
            </div>

            <div ref={chartRef}>
              <ChartPreview option={option} meta={meta}/>
            </div>
          </div>
        </div>
      </div>
  );
}