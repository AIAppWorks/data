import React from 'react';

export default function ChartAnnotation({
                                            title, onTitleChange,
                                            desc, onDescChange,
                                            annotation, onAnnotationChange
                                        }) {
    // 统一的 Label 样式
    const labelClass = "text-[11px] font-bold text-gray-500 tracking-wide mb-1 block";

    // 统一的 Input/Textarea 基础样式
    const inputBaseClass = `
    w-full px-2 py-1 text-[12px] leading-snug
    rounded-none border border-gray-200 
    bg-white text-gray-800 placeholder:text-gray-400
    outline-none transition-all duration-200
    focus:border-green-600 focus:bg-gray-50/30
  `;

    return (
        <div className="flex flex-col gap-3 py-1">

            {/* 1. 图表标题 - 单行输入 */}
            <div className="flex flex-col">
                <label className={labelClass}>图表标题</label>
                <input
                    type="text"
                    value={title}
                    onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="给图表起一个清晰的名字..."
                    className={`${inputBaseClass} h-6`}
                />
            </div>

            {/* 2. 图表说明 - 短文本 */}
            <div className="flex flex-col">
                <label className={labelClass}>详细说明</label>
                <textarea
                    value={desc}
                    onChange={(e) => onDescChange(e.target.value)}
                    placeholder="添加一段简短的背景描述（选填）"
                    rows={2}
                    className={`${inputBaseClass} resize-none min-h-0`}
                />
            </div>

            {/* 3. 图表注释 - 补充信息 */}
            <div className="flex flex-col">
                <label className={labelClass}>图表注释</label>
                <textarea
                    value={annotation}
                    onChange={(e) => onAnnotationChange(e.target.value)}
                    placeholder="数据来源或特殊说明..."
                    rows={2}
                    className={`${inputBaseClass} resize-none min-h-0`}
                />

                {/* 辅助说明文字 */}
                <div className="flex justify-between items-center mt-1 px-0.5">
                    <span className="text-[10px] text-gray-400">将同步到预览区域</span>
                    <span className="text-[10px] text-gray-300 italic">{annotation?.length || 0} 字</span>
                </div>
            </div>

            {/* 分隔线 */}
            <div className="border-t border-gray-100 pt-1.5">
                <p className="text-[10px] text-gray-400 italic font-light">
                    提示：标题和说明通常显示在图表顶部，注释显示在底部。
                </p>
            </div>
        </div>
    );
}