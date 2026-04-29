import { parseData } from './parseData';

export function barDefault() {
    const option = {
        xAxis: {
            type: 'category',
            data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        },
        yAxis: {
            type: 'value'
        },
        series: [
            {
                data: [100, 200, 150, 80, 70, 110, 130],
                type: 'bar'
            }
        ]
    };
    return option
}

export function barBasic() {
    const option = {
        xAxis: {
            type: 'category',
            data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        },
        yAxis: {
            type: 'value'
        },
        series: [
            {
                data: [120, 200, 150, 80, 70, 110, 130],
                type: 'bar'
            }
        ]
    };
    return option
}

export function barLabelRotation(rows , columns = [], xAxis = [], yAxis = []) {

    console.log("rows:: ", Array.isArray(rows));
    console.log("columns:: ", Array.isArray(columns));

    if (!Array.isArray(rows) || !Array.isArray(columns) || rows.length === 0 || columns.length === 0) {
        return {
            xAxis: { type: 'category', data: [] },
            yAxis: { type: 'value' },
            series: [],
            tooltip: { trigger: 'axis' },
            legend: { data: [] },
        };
    }

    // x 轴数据
    const xData = rows.map((row) => {
        if (!row) return '';
        return xAxis.map((colIndex) => row[colIndex] ?? '').join(' - ');
    });

    // series
    const series = yAxis.map((colIndex) => ({
        name: columns[colIndex]?.name ?? `列${colIndex}`,
        type: 'bar',
        data: rows.map((row) => Number(row?.[colIndex] ?? 0)),
        label: { show: true, rotate: 45 },
    }));

    const ret = {
        xAxis: { type: 'category', data: xData },
        yAxis: { type: 'value' },
        series,
        tooltip: { trigger: 'axis' },
        legend: { data: yAxis.map((colIndex) => columns[colIndex]?.name ?? `列${colIndex}`) },
    };
    console.log("ret: ", ret)
    return ret
}

export function barStack() {
    const option = {
        xAxis: {
            type: 'category',
            data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        },
        yAxis: {
            type: 'value'
        },
        series: [
            {
                data: [20, 200, 150, 80, 70, 110, 130],
                type: 'bar'
            }
        ]
    };
    return option
}