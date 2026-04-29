/**
 * 数据输入区域 - 粘贴或输入表格数据
 */
export default function DataInputArea({ value, onChange, placeholder }) {
  return (
    <div className="flex-1 min-h-[300px]">
      <textarea
        className="w-full h-full min-h-[300px] p-4 border border-gray-300 
          font-mono text-sm resize-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500
          placeholder:text-gray-400"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          placeholder ||
          `在此粘贴或输入数据，例如：

年份,销售额,增长率
2021,100,5%
2022,120,20%
2023,150,25%

要求：
- 第一行作为列标题
- 每行一个数据记录
- 使用逗号或制表符分隔`
        }
        spellCheck={false}
      />
    </div>
  );
}
