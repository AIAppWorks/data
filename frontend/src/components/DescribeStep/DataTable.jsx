/**
 * 数据表格 - 支持点击列头选中
 */
export default function DataTable({ headers, rows, columns, selectedColumnIndex, onSelectColumn }) {
  if (!headers?.length) {
    return (
      <div className="p-8 text-center text-gray-500 text-sm">暂无数据</div>
    );
  }

  return (
    <div className="overflow-auto max-h-[400px] border border-gray-200">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50 sticky top-0">
          <tr>
            {headers.map((h, i) => (
              <th
                key={i}
                onClick={() => onSelectColumn?.(i)}
                className={`
                  px-4 py-3 text-left font-medium cursor-pointer select-none
                  border-b border-r border-gray-200 last:border-r-0
                  hover:bg-gray-100 transition-colors
                  ${selectedColumnIndex === i ? 'bg-primary-50 ring-1 ring-primary-500 ring-inset' : ''}
                `}
              >
                {columns?.[i]?.name ?? h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} className="border-b border-gray-100 hover:bg-gray-50/50">
              {row.map((cell, ci) => {
                const col = columns?.[ci];
                const type = col?.type || 'text';
                return (
                  <td
                    key={ci}
                    className={`
                      px-4 py-2 border-r border-gray-100 last:border-r-0
                      ${type === 'number' ? 'text-right text-blue-600' : ''}
                      ${type === 'date' ? 'text-center text-green-700' : ''}
                      ${type === 'text' ? 'text-left text-gray-900' : ''}
                    `}
                  >
                    {cell || '—'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
