import React from 'react';
import * as XLSX from "xlsx";
import { FileUp } from 'lucide-react';

/**
 * 上传方式：仅支持本地文件（CSV/Excel），数据统一从后端获取，无示例数据。
 */
export default function UploadOptions({ onUpload }) {
  /**
   * SheetJS Worksheet 转为 FortuneSheet 的 celldata 结构
   */
  const convertSheetToFortune = (worksheet) => {
    const celldata = [];
    const range = XLSX.utils.decode_range(worksheet['!ref'] || "A1");

    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const cellAddress = XLSX.utils.encode_cell({ r, c });
        const cell = worksheet[cellAddress];

        if (cell) {
          celldata.push({
            r,
            c,
            v: {
              v: cell.v,
              m: cell.w || String(cell.v),
              ct: { fa: "General", t: cell.t === 'n' ? 'n' : 's' },
              bl: r === 0 ? 1 : 0,
              ht: cell.t === 'n' ? 2 : 1,
              vt: 1,
            },
          });
        }
      }
    }
    return celldata;
  };

  /**
   * 选择本地文件后解析为 FortuneSheet 数据并回调
   */
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isCsv = /\.csv$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const ab = evt.target.result;
      const u8 = new Uint8Array(ab);
      const options = isCsv ? { type: 'array', codepage: 936 } : { type: 'array' };
      const workbook = XLSX.read(u8, options);
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

      const fortuneData = [{
        name: firstSheetName || "工作表1",
        celldata: convertSheetToFortune(worksheet),
        status: 1,
        order: 0,
        config: {},
      }];

      onUpload?.(fortuneData);
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  return (
    <div className="flex flex-wrap items-center gap-3 bg-white p-3 rounded-xl shadow-sm">
      <label className="flex items-center gap-2 px-1 py-1 bg-indigo-600 text-white text-sm font-bold rounded-lg cursor-pointer hover:bg-indigo-700 transition-all duration-150 shadow-md active:scale-95">
        <FileUp size={16} />
        <span>导入数据 (CSV/Excel)</span>
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileChange}
          className="hidden"
        />
      </label>
    </div>
  );
}
