import { useEffect, useMemo, useState } from 'react';
import ChartConfig from './ChartConfig';
import ChartAnnotation from './ChartAnnotation';
import ChartPreview from './ChartPreview';
import ChartTypeSelector from './ChartTypeSelector';
import { log } from '../../utils/eventLog';
import { getChartSeries } from '../../utils/api';

/**
 * schema 类型与轴映射：
 * - category → 横轴
 * - percent | amount | number → 纵轴
 * - id | rank | datetime → 两轴均不展示
 */
const X_AXIS_TYPES = ['category'];
const Y_AXIS_TYPES = ['percent', 'amount', 'number'];
const HIDDEN_TYPES = ['id', 'rank', 'datetime'];

function inferColumnType(values) {
  const valid = values.filter(v => v != null && v !== '');
  if (!valid.length) return 'unknown';
  if (valid.every(v => !isNaN(v) && v !== '')) return 'number';
  if (valid.every(v => !isNaN(Date.parse(v)))) return 'date';
  return 'string';
}

/** 从 celldata 构建 2D 数组（含表头） */
function celldataToData(celldata) {
  if (!Array.isArray(celldata) || celldata.length === 0) return [];
  const rowMap = {};
  let maxCol = 0;
  celldata.forEach((cell) => {
    const r = cell.r;
    if (!rowMap[r]) rowMap[r] = [];
    rowMap[r][cell.c] = cell.v?.m ?? cell.v?.v ?? '';
    if (cell.c > maxCol) maxCol = cell.c;
  });
  const sortedRows = Object.keys(rowMap).map(Number).sort((a, b) => a - b);
  return sortedRows.map((r) => {
    const row = rowMap[r];
    const out = [];
    for (let c = 0; c <= maxCol; c++) out.push(row[c] ?? '');
    return out;
  });
}

export default function VisualizeStep({ rawData, columns: columnsProp, fileId }) {
  // --- UI 状态 ---
  const [xAxisLabel, setXAxisLabel] = useState('维度');
  const [yAxisLabel, setYAxisLabel] = useState('数值');
  const [chartType, setChartType] = useState('bar');
  /** 各图表类型的子类型：柱状图 | 折线图 | 饼图 | 条形图 | 雷达图 */
  const [barChartSubType, setBarChartSubType] = useState('grouped');
  const [lineChartSubType, setLineChartSubType] = useState('line');
  const [pieChartSubType, setPieChartSubType] = useState('normal');
  const [barHorizontalChartSubType, setBarHorizontalChartSubType] = useState('basic');
  const [radarChartSubType, setRadarChartSubType] = useState('basic');
  const [title, setTitle] = useState('您可自定义标题（左侧）');
  const [desc, setDesc] = useState('左侧自定义描述（左侧）');
  const [annotation, setAnnotation] = useState('您可自定义标注（左侧）');
  

  // --- 坐标轴状态 ---
  const [xAxis, setXAxis] = useState([]);
  const [yAxis, setYAxis] = useState([]);
  /** 每个纵轴列对应的聚合方式：{ [colIndex]: 'sum'|'max'|'min'|'avg' } */
  const [yAxisAggregationMap, setYAxisAggregationMap] = useState({});

  // 标记用户是否进行过手动干预
  const [isUserConfigured, setIsUserConfigured] = useState(false);

  /** 后端返回的图表数据（categories + series），为空则使用前端本地计算 */
  const [backendChartData, setBackendChartData] = useState(null);
  const [chartSeriesLoading, setChartSeriesLoading] = useState(false);

  /**
   * 1. 派生变量：解析列元数据 (column_arr)
   * 若传入 columns（含 schema 类型），则用其；否则从 rawData 推断
   */
  const column_arr = useMemo(() => {
    if (Array.isArray(columnsProp) && columnsProp.length > 0) return columnsProp;
    console.log("columnsProp: ", columnsProp)
    const sheet = rawData?.[0];
    let rows = sheet?.data;
    if (!Array.isArray(rows) || rows.length === 0) {
      if (Array.isArray(sheet?.celldata) && sheet.celldata.length > 0) {
        rows = celldataToData(sheet.celldata);
      } else return [];
    }
    const headerRow = rows[0];
    const dataRows = rows.slice(1);
    return (Array.isArray(headerRow) ? headerRow : [])
      .map((cell, i) => {
        const name = cell?.v ?? cell ?? '';
        if (name === '') return null;
        const columnValues = dataRows.map(r => r?.[i]?.v ?? r?.[i] ?? null);
        return { name: String(name), index: i, type: inferColumnType(columnValues) };
      })
      .filter(Boolean);
  }, [rawData, columnsProp]);

  /**
   * 2. 派生变量：解析纯数据行 (dataRows)
   */
  const dataRows = useMemo(() => {
    const sheet = rawData?.[0];
    let rows = sheet?.data;
    if (!Array.isArray(rows) || rows.length === 0) {
      if (Array.isArray(sheet?.celldata) && sheet.celldata.length > 0) {
        rows = celldataToData(sheet.celldata);
      } else return [];
    }
    return rows.slice(1).map(row =>
      Array.isArray(row) ? row.map(cell => (cell?.v ?? cell ?? null)) : []
    );
  }, [rawData]);

  /**
   * 3. 自动化与重置逻辑
   * 监听 column_arr 的变化（即数据源变化），自动应用默认选中策略
   */
  useEffect(() => {
    if (column_arr.length === 0) {
      setXAxis([]);
      setYAxis([]);
      setIsUserConfigured(false);
      return;
    }

    // 仅在用户未手动配置时执行自动分配
    if (!isUserConfigured) {
      // schema 类型：category→横轴，percent|amount|number→纵轴，id|rank|datetime→不展示
      const xCandidates = column_arr.filter(col => X_AXIS_TYPES.includes(col.type));
      const yCandidates = column_arr.filter(col => Y_AXIS_TYPES.includes(col.type));
      const firstString = column_arr.find(col => col.type === 'string');
      const firstNumber = column_arr.find(col => col.type === 'number');

      const defaultX = xCandidates.length > 0 ? [xCandidates[0].index]
        : firstString ? [firstString.index] : (column_arr[0] ? [column_arr[0].index] : []);
      const defaultY = yCandidates.length > 0 ? [yCandidates[0].index]
        : firstNumber ? [firstNumber.index] : [];

      setXAxis(defaultX);
      setYAxis(defaultY);
    }
  }, [column_arr, isUserConfigured]);

  // 当外部数据源彻底更换时，重置锁定标记
  useEffect(() => {
    setIsUserConfigured(false);
  }, [rawData]);

  /**
   * 4. 交互处理
   */
  const handleXAxisChange = (val) => {
    setXAxis(val);
    setIsUserConfigured(true);
  };

  const handleYAxisChange = (val) => {
    setYAxis(val);
    setIsUserConfigured(true);
  };

  /**
   * 请求后端计算图表 series（横轴/纵轴选择变化或图表类型变化时）
   */
  useEffect(() => {
    if (!fileId || xAxis.length === 0 || yAxis.length === 0 || column_arr.length === 0) {
      setBackendChartData(null);
      return;
    }
    const xAxisColumns = xAxis.map(idx => column_arr.find(c => c.index === idx)?.name).filter(Boolean);
    const yAxisColumns = yAxis.map(idx => column_arr.find(c => c.index === idx)?.name).filter(Boolean);
    if (xAxisColumns.length === 0 || yAxisColumns.length === 0) {
      setBackendChartData(null);
      return;
    }
    const yAxisAggregation = {};
    yAxis.forEach(idx => {
      const name = column_arr.find(c => c.index === idx)?.name;
      if (name) yAxisAggregation[name] = yAxisAggregationMap[idx] ?? 'max';
    });

    let canceled = false;
    setChartSeriesLoading(true);
    setBackendChartData(null);
    getChartSeries({
      file_id: String(fileId),
      chart_type: chartType,
      x_axis_columns: xAxisColumns,
      y_axis_columns: yAxisColumns,
      y_axis_aggregation: yAxisAggregation,
    })
      .then((data) => {
        if (!canceled && data?.categories && Array.isArray(data.series)) {
          setBackendChartData(data);
        }
      })
      .catch(() => {
        if (!canceled) setBackendChartData(null);
      })
      .finally(() => {
        if (!canceled) setChartSeriesLoading(false);
      });
    return () => { canceled = true; };
  }, [fileId, xAxis, yAxis, column_arr, yAxisAggregationMap, chartType]);

  /**
   * 5. 生成 ECharts Option
   * 优先使用后端返回的 categories + series；失败或未请求时使用前端本地计算
   */
  const option = useMemo(() => {
    // 若有后端返回数据，直接用其构建 option
    if (backendChartData?.categories && Array.isArray(backendChartData.series) && backendChartData.series.length > 0) {
      const orderedCategories = backendChartData.categories;
      let series = backendChartData.series.map(s => ({
        name: s.name ?? '',
        type: chartType === 'pie' ? 'pie' : chartType === 'line' ? 'line' : (chartType === 'bar-horizontal' ? 'bar' : 'bar'),
        data: Array.isArray(s.data) ? [...s.data] : [],
        barMaxWidth: 50,
        ...(chartType === 'bar' && (barChartSubType === 'stacked' || barChartSubType === 'percentStacked') ? { stack: 'total' } : {}),
        ...(chartType === 'bar-horizontal' && (barHorizontalChartSubType === 'stacked' || barHorizontalChartSubType === 'percentStacked') ? { stack: 'total' } : {}),
        ...(chartType === 'line' ? {
          smooth: lineChartSubType === 'smooth',
          step: lineChartSubType === 'step' ? 'end' : false,
          stack: lineChartSubType === 'stacked' ? 'total' : undefined,
          areaStyle: (lineChartSubType === 'area' || lineChartSubType === 'stacked') ? {} : undefined,
        } : {}),
      }));

      // 百分比堆积：按类别转为 100% 占比
      const toPercentStacked = (sList) => {
        const n = orderedCategories.length;
        return sList.map(ss => ({
          ...ss,
          data: ss.data.map((v, i) => {
            const total = sList.reduce((sum, s) => sum + (s.data[i] || 0), 0);
            return total > 0 ? Math.round((v / total) * 1000) / 10 : 0;
          }),
        }));
      };
      if (chartType === 'bar' && barChartSubType === 'percentStacked') series = toPercentStacked(series);
      if (chartType === 'bar-horizontal' && barHorizontalChartSubType === 'percentStacked') series = toPercentStacked(series);

      if (chartType === 'pie') {
        const firstSeries = series[0];
        const pieData = orderedCategories.map((name, i) => ({ name: name || `数据点 ${i + 1}`, value: firstSeries?.data?.[i] ?? 0 }));
        const radiusMap = { normal: ['40%', '70%'], doughnut: ['45%', '70%'], nested: undefined, calendar: ['35%', '65%'] };
        if (pieChartSubType === 'nested' && series.length >= 2) {
          const outer = orderedCategories.map((n, i) => ({ name: n, value: series[0]?.data?.[i] ?? 0 }));
          const inner = orderedCategories.map((n, i) => ({ name: n, value: series[1]?.data?.[i] ?? 0 }));
          return {
            tooltip: { trigger: 'item' },
            legend: { orient: 'vertical', left: 'left', data: pieData.map(d => d.name) },
            series: [
              { type: 'pie', radius: ['45%', '65%'], data: outer, emphasis: { itemStyle: { shadowBlur: 10 } } },
              { type: 'pie', radius: ['0%', '35%'], data: inner, emphasis: { itemStyle: { shadowBlur: 10 } } },
            ],
          };
        }
        const radius = radiusMap[pieChartSubType] || radiusMap.normal;
        return {
          tooltip: { trigger: 'item' },
          legend: { orient: 'vertical', left: 'left', data: pieData.map(d => d.name) },
          series: [{ type: 'pie', radius, center: pieChartSubType === 'calendar' ? ['35%', '50%'] : undefined, data: pieData, emphasis: { itemStyle: { shadowBlur: 10 } } }],
        };
      }

      if (chartType === 'radar') {
        const maxVal = Math.max(...series.flatMap(s => s.data).filter(v => typeof v === 'number'), 1);
        const indicators = orderedCategories.map(name => ({ name: name || '指标', max: maxVal }));
        const radarSeries = series.map(s => ({ name: s.name, value: s.data, ...(radarChartSubType === 'filled' ? { areaStyle: {} } : {}) }));
        return {
          tooltip: { trigger: 'item' },
          legend: { bottom: 10, data: series.map(s => s.name) },
          radar: { indicator: indicators, shape: 'polygon' },
          series: [{ type: 'radar', data: radarSeries }],
        };
      }

      if (chartType === 'bar-horizontal') {
        let cats = orderedCategories;
        let srs = series;
        if (barHorizontalChartSubType === 'sort' && series.length > 0) {
          const sums = orderedCategories.map((_, i) => series.reduce((s, ss) => s + (ss.data[i] || 0), 0));
          const indices = sums.map((_, i) => i).sort((a, b) => sums[b] - sums[a]);
          cats = indices.map(i => orderedCategories[i]);
          srs = series.map(ss => ({ ...ss, data: indices.map(i => ss.data[i]) }));
        }
        const axisLabel = barHorizontalChartSubType === 'percentStacked' ? { formatter: '{value}%' } : undefined;
        return {
          tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
          legend: { bottom: 10, data: srs.map(s => s.name) },
          grid: { top: '10%', left: '3%', right: '4%', bottom: '15%', containLabel: true },
          xAxis: { type: 'value', name: xAxisLabel, axisLabel, splitLine: { lineStyle: { type: 'dashed' } } },
          yAxis: { type: 'category', data: cats, name: yAxisLabel, axisLabel: { interval: 'auto' } },
          series: srs,
        };
      }

      return {
        tooltip: { trigger: 'axis', axisPointer: { type: chartType === 'line' ? 'cross' : 'shadow' } },
        legend: { bottom: 10, data: series.map(s => s.name) },
        grid: { top: '10%', left: '3%', right: '4%', bottom: '15%', containLabel: true },
        xAxis: { type: 'category', data: orderedCategories, name: xAxisLabel, axisLabel: { rotate: orderedCategories.length > 10 ? 45 : 0, interval: 'auto' } },
        yAxis: { type: 'value', name: yAxisLabel, axisLabel: barChartSubType === 'percentStacked' ? { formatter: '{value}%' } : undefined, splitLine: { lineStyle: { type: 'dashed' } } },
        series,
      };
    }

    // -----------------------
    // 前端本地计算（无 fileId 或后端未返回时）
    // -----------------------
    const validRows = dataRows.filter((row) => {
      if (!Array.isArray(row)) return false;

      return row.some((cell) => {
        return cell !== null && cell !== undefined && cell !== "";
      });
    });

    // 必须有数据且至少选中了一个 Y 轴指标
    if (!validRows.length || !column_arr.length || yAxis.length === 0) {
      return null;
    }

    // 提取 X 轴类别数据（每行一个）
    const xCategories = validRows.map(row => {
      if (xAxis.length === 0) return '数据点';
      return xAxis.map(idx => row[idx] ?? '').join('-');
    });

    // 按 X 类别去重并保持顺序，用于聚合后的横轴
    const orderedCategories = [];
    const seenCat = new Set();
    for (const c of xCategories) {
      if (!seenCat.has(c)) { seenCat.add(c); orderedCategories.push(c); }
    }

    const aggFn = (vals, aggType) => {
      if (vals.length === 0) return 0;
      const nums = vals.map(v => (isNaN(parseFloat(v)) ? 0 : parseFloat(v)));
      const type = aggType || 'max';
      switch (type) {
        case 'sum': return nums.reduce((a, b) => a + b, 0);
        case 'max': return Math.max(...nums);
        case 'min': return Math.min(...nums);
        case 'avg': return nums.reduce((a, b) => a + b, 0) / nums.length;
        default: return Math.max(...nums);
      }
    };

    // 提取 Y 轴 Series 数据（每个指标按自己的聚合方式对同一 X 类别下的值做 sum/max/min/avg）
    const seriesType = chartType === 'pie' ? 'pie' : chartType === 'line' ? 'line' : 'bar';
    let series = yAxis.map(idx => {
      const colInfo = column_arr.find(c => c.index === idx);
      const aggType = yAxisAggregationMap[idx] ?? 'max';
      const data = orderedCategories.map(cat => {
        const vals = validRows.filter((_, i) => xCategories[i] === cat).map(row => row[idx]);
        return aggFn(vals, aggType);
      });
      const base = {
        name: colInfo?.name || `指标-${idx}`,
        type: seriesType,
        data,
        barMaxWidth: 50,
        ...(chartType === 'bar' && (barChartSubType === 'stacked' || barChartSubType === 'percentStacked') ? { stack: 'total' } : {}),
        ...(chartType === 'bar-horizontal' && (barHorizontalChartSubType === 'stacked' || barHorizontalChartSubType === 'percentStacked') ? { stack: 'total' } : {}),
        ...(chartType === 'line' ? {
          smooth: lineChartSubType === 'smooth',
          step: lineChartSubType === 'step' ? 'end' : false,
          stack: lineChartSubType === 'stacked' ? 'total' : undefined,
          areaStyle: (lineChartSubType === 'area' || lineChartSubType === 'stacked') ? {} : undefined,
        } : {}),
      };
      return base;
    });

    const toPercentStacked = (sList) => sList.map(ss => ({
      ...ss,
      data: ss.data.map((v, i) => {
        const total = sList.reduce((sum, s) => sum + (s.data[i] || 0), 0);
        return total > 0 ? Math.round((v / total) * 1000) / 10 : 0;
      }),
    }));
    if (chartType === 'bar' && barChartSubType === 'percentStacked') series = toPercentStacked(series);
    if (chartType === 'bar-horizontal' && barHorizontalChartSubType === 'percentStacked') series = toPercentStacked(series);

    // 正负条形图：仅取第一个系列，正负分开展示
    if (chartType === 'bar-horizontal' && barHorizontalChartSubType === 'posneg' && series.length > 0) {
      series = [{ name: series[0].name, data: series[0].data }];
    }

    // 动态排序柱状图：按数值降序重排类别与 series
    let finalCategories = orderedCategories;
    if (chartType === 'bar-horizontal' && barHorizontalChartSubType === 'sort' && series.length > 0 && orderedCategories.length > 0) {
      const sums = orderedCategories.map((_, i) => series.reduce((s, ss) => s + (ss.data[i] || 0), 0));
      const indices = sums.map((_, i) => i).sort((a, b) => sums[b] - sums[a]);
      finalCategories = indices.map(i => orderedCategories[i]);
      series = series.map(ss => ({ ...ss, data: indices.map(i => ss.data[i]) }));
    }

    // 饼图
    if (chartType === 'pie') {
      const firstSeries = series[0];
      const pieData = orderedCategories.map((name, i) => ({ name: name || `数据点 ${i + 1}`, value: firstSeries?.data[i] ?? 0 }));
      const radiusMap = { normal: ['40%', '70%'], doughnut: ['45%', '70%'], nested: undefined, calendar: ['35%', '65%'] };
      if (pieChartSubType === 'nested' && series.length >= 2) {
        const outer = orderedCategories.map((n, i) => ({ name: n, value: series[0]?.data?.[i] ?? 0 }));
        const inner = orderedCategories.map((n, i) => ({ name: n, value: series[1]?.data?.[i] ?? 0 }));
        return {
          tooltip: { trigger: 'item' },
          legend: { orient: 'vertical', left: 'left', data: pieData.map(d => d.name) },
          series: [
            { type: 'pie', radius: ['45%', '65%'], data: outer, emphasis: { itemStyle: { shadowBlur: 10 } } },
            { type: 'pie', radius: ['0%', '35%'], data: inner, emphasis: { itemStyle: { shadowBlur: 10 } } },
          ],
        };
      }
      const radius = radiusMap[pieChartSubType] || radiusMap.normal;
      return {
        tooltip: { trigger: 'item' },
        legend: { orient: 'vertical', left: 'left', data: pieData.map(d => d.name) },
        series: [{ type: 'pie', radius, center: pieChartSubType === 'calendar' ? ['35%', '50%'] : undefined, data: pieData, emphasis: { itemStyle: { shadowBlur: 10 } } }],
      };
    }

    // 雷达图
    if (chartType === 'radar') {
      const maxVal = Math.max(...series.flatMap(s => s.data).filter(v => typeof v === 'number'), 1);
      const indicators = orderedCategories.map(name => ({ name: name || '指标', max: maxVal }));
      const radarSeries = series.map(s => ({ name: s.name, value: s.data, ...(radarChartSubType === 'filled' ? { areaStyle: {} } : {}) }));
      return {
        tooltip: { trigger: 'item' },
        legend: { bottom: 10, data: series.map(s => s.name) },
        radar: { indicator: indicators, shape: 'polygon' },
        series: [{ type: 'radar', data: radarSeries }],
      };
    }

    // 条形图（横向）
    if (chartType === 'bar-horizontal') {
      const axisLabel = barHorizontalChartSubType === 'percentStacked' ? { formatter: '{value}%' } : undefined;
      return {
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { bottom: 10, data: series.map(s => s.name) },
        grid: { top: '10%', left: '3%', right: '4%', bottom: '15%', containLabel: true },
        xAxis: { type: 'value', name: xAxisLabel, axisLabel, splitLine: { lineStyle: { type: 'dashed' } } },
        yAxis: { type: 'category', data: finalCategories, name: yAxisLabel, axisLabel: { interval: 'auto' } },
        series,
      };
    }

    // 柱状图 / 折线图
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: chartType === 'line' ? 'cross' : 'shadow' } },
      legend: { bottom: 10, data: series.map(s => s.name) },
      grid: { top: '10%', left: '3%', right: '4%', bottom: '15%', containLabel: true },
      xAxis: { type: 'category', data: orderedCategories, name: xAxisLabel, axisLabel: { rotate: orderedCategories.length > 10 ? 45 : 0, interval: 'auto' } },
      yAxis: { type: 'value', name: yAxisLabel, axisLabel: barChartSubType === 'percentStacked' ? { formatter: '{value}%' } : undefined, splitLine: { lineStyle: { type: 'dashed' } } },
      series,
    };
  }, [backendChartData, dataRows, column_arr, xAxis, yAxis, yAxisAggregationMap, chartType, barChartSubType, lineChartSubType, pieChartSubType, barHorizontalChartSubType, radarChartSubType, xAxisLabel, yAxisLabel]);





  const meta = useMemo(() => ({ title, desc, annotation }), [title, desc, annotation]);

  return (
      <div className="flex-1 min-w-0 h-full overflow-hidden flex gap-0 bg-slate-50">
        {/* 左侧配置栏 */}
        <div className="w-[300px] flex-shrink-0 bg-white border-r border-gray-200 px-3 py-3 space-y-4 overflow-y-auto shadow-sm">
          <section>
            <h3 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">图表类型</h3>
            <ChartTypeSelector
              selectedType={chartType}
              onSelect={(type) => {
                log('chart_type_change', { chart_type: type });
                setChartType(type);
                if (type === 'bar') setBarChartSubType('grouped');
                else if (type === 'line') setLineChartSubType('line');
                else if (type === 'pie') setPieChartSubType('normal');
                else if (type === 'bar-horizontal') setBarHorizontalChartSubType('basic');
                else if (type === 'radar') setRadarChartSubType('basic');
              }}
            />
          </section>

          <section className="pt-3 border-t border-gray-50">
            <ChartConfig
                columns={column_arr}
                xAxis={xAxis}
                onXAxis={handleXAxisChange}
                yAxis={yAxis}
                onYAxis={handleYAxisChange}
                yAxisAggregationMap={yAxisAggregationMap}
                onYAxisAggregationChange={(colIndex, value) => setYAxisAggregationMap((prev) => ({ ...prev, [colIndex]: value }))}
                xAxisLabel={xAxisLabel}
                onXAxisLabelChange={setXAxisLabel}
                yAxisLabel={yAxisLabel}
                onYAxisLabelChange={setYAxisLabel}
            />
          </section>

          <section className="pt-3 border-t border-gray-50">
            <ChartAnnotation
                title={title} onTitleChange={setTitle}
                desc={desc} onDescChange={setDesc}
                annotation={annotation} onAnnotationChange={setAnnotation}
            />
          </section>
        </div>

        {/* 右侧预览区：头部为当前图表类型对应的子类，随左侧图表类型变动 */}
        <div className="flex-1 flex flex-col overflow-auto p-1.5">
          <div className="mb-2 flex-shrink-0">
            <div className="flex gap-1.5 flex-wrap">
              {chartType === 'bar' && [
                { id: 'grouped', label: '基础', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><rect x="8" y="24" width="10" height="16" fill="#6366f1" rx="1" /><rect x="22" y="24" width="10" height="16" fill="#6366f1" rx="1" /><rect x="36" y="24" width="10" height="16" fill="#6366f1" rx="1" /><rect x="50" y="24" width="10" height="16" fill="#6366f1" rx="1" /><rect x="12" y="20" width="6" height="20" fill="#818cf8" rx="1" /><rect x="26" y="14" width="6" height="26" fill="#818cf8" rx="1" /><rect x="40" y="18" width="6" height="22" fill="#818cf8" rx="1" /><rect x="54" y="10" width="6" height="30" fill="#818cf8" rx="1" /></svg> },
                { id: 'stacked', label: '堆积', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><rect x="10" y="28" width="14" height="12" fill="#6366f1" rx="1" /><rect x="10" y="16" width="14" height="12" fill="#818cf8" rx="1" /><rect x="10" y="4" width="14" height="12" fill="#a5b4fc" rx="1" /><rect x="32" y="24" width="14" height="20" fill="#6366f1" rx="1" /><rect x="32" y="12" width="14" height="12" fill="#818cf8" rx="1" /><rect x="32" y="4" width="14" height="8" fill="#a5b4fc" rx="1" /><rect x="54" y="20" width="14" height="24" fill="#6366f1" rx="1" /><rect x="54" y="8" width="14" height="12" fill="#818cf8" rx="1" /><rect x="54" y="4" width="14" height="4" fill="#a5b4fc" rx="1" /></svg> },
                { id: 'percentStacked', label: '百分比堆积', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><rect x="10" y="28" width="14" height="12" fill="#6366f1" rx="1" /><rect x="10" y="16" width="14" height="12" fill="#818cf8" rx="1" /><rect x="10" y="4" width="14" height="12" fill="#a5b4fc" rx="1" /><rect x="32" y="24" width="14" height="20" fill="#6366f1" rx="1" /><rect x="32" y="12" width="14" height="12" fill="#818cf8" rx="1" /><rect x="32" y="4" width="14" height="8" fill="#a5b4fc" rx="1" /><rect x="54" y="20" width="14" height="24" fill="#6366f1" rx="1" /><rect x="54" y="8" width="14" height="12" fill="#818cf8" rx="1" /><rect x="54" y="4" width="14" height="4" fill="#a5b4fc" rx="1" /></svg> },
              ].map((item) => (
                <button key={item.id} type="button" onClick={() => { log('chart_subtype_change', { chart_type: 'bar', subtype: item.id }); setBarChartSubType(item.id); }} className={`flex flex-col items-center rounded border p-0.5 transition-all min-w-[56px] ${barChartSubType === item.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'}`}>
                  <span className="mb-0 [&>svg]:w-10 [&>svg]:h-[22px] block">{item.svg}</span>
                  <span className={`text-[10px] text-center leading-tight ${barChartSubType === item.id ? 'text-indigo-600 font-medium' : 'text-slate-600'}`}>{item.label}</span>
                </button>
              ))}
              {chartType === 'line' && [
                { id: 'line', label: '基础', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><polyline points="6,28 18,20 30,24 42,14 54,10" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="6" cy="28" r="2" fill="#6366f1" /><circle cx="18" cy="20" r="2" fill="#6366f1" /><circle cx="30" cy="24" r="2" fill="#6366f1" /><circle cx="42" cy="14" r="2" fill="#6366f1" /><circle cx="54" cy="10" r="2" fill="#6366f1" /></svg> },
                { id: 'smooth', label: '平滑', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><path d="M6 28 Q18 20 30 24 T54 10" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" /><circle cx="6" cy="28" r="2" fill="#6366f1" /><circle cx="30" cy="24" r="2" fill="#6366f1" /><circle cx="54" cy="10" r="2" fill="#6366f1" /></svg> },
                { id: 'step', label: '阶梯图', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><polyline points="6,28 18,28 18,20 30,20 30,14 42,14 42,10 54,10" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="6" cy="28" r="2" fill="#6366f1" /><circle cx="30" cy="20" r="2" fill="#6366f1" /><circle cx="54" cy="10" r="2" fill="#6366f1" /></svg> },
                { id: 'stacked', label: '堆叠', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><path d="M6 44 L6 28 L18 20 L30 24 L42 14 L54 10 L74 10 L74 44 Z" fill="rgba(99,102,241,0.4)" stroke="#6366f1" strokeWidth="1" /><path d="M6 44 L6 20 L18 14 L30 18 L42 8 L54 6 L74 6 L74 44 Z" fill="rgba(129,140,248,0.5)" stroke="#818cf8" strokeWidth="1" /></svg> },
                { id: 'area', label: '面积图', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><path d="M6 44 L6 28 L18 20 L30 24 L42 14 L54 10 L74 10 L74 44 Z" fill="rgba(99,102,241,0.3)" stroke="#6366f1" strokeWidth="1.5" /></svg> },
              ].map((item) => (
                <button key={item.id} type="button" onClick={() => { log('chart_subtype_change', { chart_type: 'line', subtype: item.id }); setLineChartSubType(item.id); }} className={`flex flex-col items-center rounded border p-1 transition-all min-w-[56px] ${lineChartSubType === item.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'}`}>
                  <span className="mb-0 [&>svg]:w-10 [&>svg]:h-[22px] block">{item.svg}</span>
                  <span className={`text-[10px] text-center leading-tight ${lineChartSubType === item.id ? 'text-indigo-600 font-medium' : 'text-slate-600'}`}>{item.label}</span>
                </button>
              ))}
              {chartType === 'pie' && [
                { id: 'normal', label: '基础', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><circle cx="40" cy="22" r="16" fill="none" stroke="#e2e8f0" strokeWidth="2" /><path d="M40 22 L40 6 A16 16 0 0 1 54 22 Z" fill="#6366f1" /><path d="M40 22 L54 22 A16 16 0 0 1 48 36 Z" fill="#818cf8" /><path d="M40 22 L48 36 A16 16 0 0 1 24 36 Z" fill="#a5b4fc" /></svg> },
                { id: 'doughnut', label: '环形图', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><circle cx="40" cy="22" r="16" fill="none" stroke="#e2e8f0" strokeWidth="4" /><circle cx="40" cy="22" r="10" fill="white" /><path d="M40 22 L40 6 A16 16 0 0 1 54 22 Z" fill="#6366f1" /><path d="M40 22 L54 22 A16 16 0 0 1 48 36 Z" fill="#818cf8" /><path d="M40 22 L48 36 A16 16 0 0 1 24 36 Z" fill="#a5b4fc" /></svg> },
                { id: 'nested', label: '嵌套环形图', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><circle cx="40" cy="22" r="16" fill="none" stroke="#e2e8f0" strokeWidth="3" /><circle cx="40" cy="22" r="10" fill="white" /><circle cx="40" cy="22" r="12" fill="none" stroke="#6366f1" strokeWidth="4" /><circle cx="40" cy="22" r="6" fill="white" /><path d="M40 22 L40 10 A12 12 0 0 1 50 22 Z" fill="#6366f1" /><path d="M40 22 L50 22 A12 12 0 0 1 44 32 Z" fill="#818cf8" /></svg> },
                { id: 'calendar', label: '日历饼图', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><circle cx="36" cy="22" r="12" fill="none" stroke="#e2e8f0" strokeWidth="2" /><path d="M36 22 L36 10 A12 12 0 0 1 48 22 Z" fill="#6366f1" /><path d="M36 22 L48 22 A12 12 0 0 1 42 32 Z" fill="#818cf8" /><path d="M36 22 L42 32 A12 12 0 0 1 24 32 Z" fill="#a5b4fc" /></svg> },
              ].map((item) => (
                <button key={item.id} type="button" onClick={() => { log('chart_subtype_change', { chart_type: 'pie', subtype: item.id }); setPieChartSubType(item.id); }} className={`flex flex-col items-center rounded border p-0.5 transition-all min-w-[56px] ${pieChartSubType === item.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'}`}>
                  <span className="mb-0 [&>svg]:w-10 [&>svg]:h-[22px] block">{item.svg}</span>
                  <span className={`text-[10px] text-center leading-tight ${pieChartSubType === item.id ? 'text-indigo-600 font-medium' : 'text-slate-600'}`}>{item.label}</span>
                </button>
              ))}
              {chartType === 'bar-horizontal' && [
                { id: 'basic', label: '基础', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><rect x="8" y="4" width="24" height="6" fill="#6366f1" rx="1" /><rect x="8" y="14" width="40" height="6" fill="#818cf8" rx="1" /><rect x="8" y="24" width="32" height="6" fill="#a5b4fc" rx="1" /></svg> },
                { id: 'stacked', label: '堆积条形图', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><rect x="8" y="4" width="20" height="8" fill="#6366f1" rx="1" /><rect x="28" y="4" width="30" height="8" fill="#818cf8" rx="1" /><rect x="58" y="4" width="10" height="8" fill="#a5b4fc" rx="1" /><rect x="8" y="18" width="40" height="8" fill="#6366f1" rx="1" /><rect x="48" y="18" width="20" height="8" fill="#818cf8" rx="1" /><rect x="8" y="32" width="15" height="8" fill="#6366f1" rx="1" /><rect x="23" y="32" width="45" height="8" fill="#818cf8" rx="1" /></svg> },
                { id: 'percentStacked', label: '百分比堆积', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><rect x="8" y="4" width="25" height="8" fill="#6366f1" rx="1" /><rect x="33" y="4" width="30" height="8" fill="#818cf8" rx="1" /><rect x="63" y="4" width="15" height="8" fill="#a5b4fc" rx="1" /><rect x="8" y="32" width="48" height="8" fill="#6366f1" rx="1" /><rect x="56" y="32" width="22" height="8" fill="#818cf8" rx="1" /></svg> },
                { id: 'posneg', label: '正负条形图', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><rect x="20" y="6" width="20" height="6" fill="#22c55e" rx="1" /><rect x="40" y="20" width="25" height="6" fill="#ef4444" rx="1" /><rect x="32" y="34" width="15" height="6" fill="#22c55e" rx="1" /></svg> },
                { id: 'sort', label: '动态排序', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><rect x="8" y="4" width="32" height="6" fill="#6366f1" rx="1" /><rect x="8" y="14" width="40" height="6" fill="#818cf8" rx="1" /><rect x="8" y="24" width="24" height="6" fill="#a5b4fc" rx="1" /><rect x="8" y="34" width="48" height="6" fill="#6366f1" rx="1" /></svg> },
              ].map((item) => (
                <button key={item.id} type="button" onClick={() => { log('chart_subtype_change', { chart_type: 'bar-horizontal', subtype: item.id }); setBarHorizontalChartSubType(item.id); }} className={`flex flex-col items-center rounded border p-1 transition-all min-w-[56px] ${barHorizontalChartSubType === item.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'}`}>
                  <span className="mb-0 [&>svg]:w-10 [&>svg]:h-[22px] block">{item.svg}</span>
                  <span className={`text-[10px] text-center leading-tight ${barHorizontalChartSubType === item.id ? 'text-indigo-600 font-medium' : 'text-slate-600'}`}>{item.label}</span>
                </button>
              ))}
              {chartType === 'radar' && [
                { id: 'basic', label: '基础', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><polygon points="40,4 60,14 56,32 24,32 20,14" fill="none" stroke="#6366f1" strokeWidth="2" /><polyline points="40,12 48,18 46,28 34,28 32,18" fill="none" stroke="#6366f1" strokeWidth="1.5" /></svg> },
                { id: 'filled', label: '填充雷达图', svg: <svg width="80" height="44" viewBox="0 0 80 44" className="block"><polygon points="40,4 60,14 56,32 24,32 20,14" fill="none" stroke="#6366f1" strokeWidth="2" /><polygon points="40,12 50,18 48,28 32,28 30,18" fill="rgba(99,102,241,0.4)" stroke="#6366f1" strokeWidth="1" /></svg> },
              ].map((item) => (
                <button key={item.id} type="button" onClick={() => { log('chart_subtype_change', { chart_type: 'radar', subtype: item.id }); setRadarChartSubType(item.id); }} className={`flex flex-col items-center rounded border p-1 transition-all min-w-[56px] ${radarChartSubType === item.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'}`}>
                  <span className="mb-0 [&>svg]:w-10 [&>svg]:h-[22px] block">{item.svg}</span>
                  <span className={`text-[10px] text-center leading-tight ${radarChartSubType === item.id ? 'text-indigo-600 font-medium' : 'text-slate-600'}`}>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-center flex-1 min-h-0">
          <div className="bg-white shadow-lg rounded-xl overflow-hidden w-full max-w-5xl border border-gray-100">
            <div className="bg-slate-50/50 px-4 py-2 border-b border-gray-100 flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">智能可视化预览</span>
              <div className="flex gap-2">
                <span className="w-2 h-2 rounded-full bg-red-400"></span>
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              </div>
            </div>
            <ChartPreview option={option} meta={meta} loading={chartSeriesLoading} />
          </div>
          </div>
        </div>
      </div>
  );
}