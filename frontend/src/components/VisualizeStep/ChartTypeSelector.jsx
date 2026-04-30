import React from "react";

/* =======================
   图表缩略图 SVG 组件
======================= */

function BarSimplePreview({ active }) {
  const color = active ? "#6366f1" : "#9ca3af";

  return (
    <svg width="60" height="40" viewBox="0 0 60 40">
      <rect x="8" y="18" width="8" height="14" fill={color} />
      <rect x="24" y="12" width="8" height="20" fill={color} />
      <rect x="40" y="6" width="8" height="26" fill={color} />
    </svg>
  );
}

/* ✅ 折线图预览 */
function LinePreview({ active }) {
  const color = active ? "#6366f1" : "#9ca3af";

  return (
    <svg width="60" height="40" viewBox="0 0 60 40">
      <polyline
        points="6,28 18,20 30,24 42,14 54,10"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 圆点 */}
      <circle cx="6" cy="28" r="2" fill={color} />
      <circle cx="18" cy="20" r="2" fill={color} />
      <circle cx="30" cy="24" r="2" fill={color} />
      <circle cx="42" cy="14" r="2" fill={color} />
      <circle cx="54" cy="10" r="2" fill={color} />
    </svg>
  );
}

function PiePreview({ active }) {
  const color = active ? "#6366f1" : "#9ca3af";
  return (
    <svg width="60" height="40" viewBox="0 0 60 40">
      <circle cx="30" cy="20" r="14" fill="none" stroke={color} strokeWidth="3" />
      <path d="M30 20 L30 6 A14 14 0 0 1 44 20 Z" fill={color} />
    </svg>
  );
}

function BarHorizontalPreview({ active }) {
  const color = active ? "#6366f1" : "#9ca3af";
  return (
    <svg width="60" height="40" viewBox="0 0 60 40">
      <rect x="8" y="4" width="20" height="6" fill={color} rx="1" />
      <rect x="8" y="14" width="32" height="6" fill={color} rx="1" />
      <rect x="8" y="24" width="24" height="6" fill={color} rx="1" />
    </svg>
  );
}

function RadarPreview({ active }) {
  const color = active ? "#6366f1" : "#9ca3af";
  return (
    <svg width="60" height="40" viewBox="0 0 60 40">
      <polygon points="30,4 50,14 46,32 14,32 10,14" fill="none" stroke={color} strokeWidth="2" />
      <polygon points="30,12 42,18 40,28 20,28 18,18" fill={color} fillOpacity="0.3" stroke={color} strokeWidth="1" />
    </svg>
  );
}

/* =======================
   图表类型配置
======================= */

const CHARTS = [
  { id: "bar", label: "柱状图", component: BarSimplePreview },
  { id: "line", label: "折线图", component: LinePreview },
  { id: "pie", label: "饼图", component: PiePreview },
  { id: "bar-horizontal", label: "条形图", component: BarHorizontalPreview },
  { id: "radar", label: "雷达图", component: RadarPreview },
];

/* =======================
   主组件
======================= */

export default function ChartTypeSelector({ selectedType, onSelect }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {CHARTS.map((type) => {
        const isActive = selectedType === type.id;
        const Preview = type.component;

        return (
          <button
            key={type.id}
            type="button"
            onClick={() => onSelect(type.id)}
            className={`
              flex flex-col items-center justify-center
              px-1.5 py-0.5
              transition-all duration-150
              border
              ${
                isActive
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
              }
            `}
          >
            <Preview active={isActive} />
            <span
              className={`text-[11px] mt-0.5 ${
                isActive ? "text-indigo-600" : "text-gray-600"
              }`}
            >
              {type.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}