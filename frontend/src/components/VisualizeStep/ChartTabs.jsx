import { useState } from 'react';

const TABS = [
  { id: 'type', label: '类型' },
  { id: 'config', label: '配置' },
  { id: 'annotation', label: '注释' },
  // { id: 'layout', label: '布局' },
];

export default function ChartTabs({ activeTab, onTabChange }) {
  return (
      // 容器增加底部边框，作为视觉基准线
      <div className="mb-1">
        <div className="flex justify-between items-center px-0">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
                <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`
                group relative flex-1 pb-2 pt-2 transition-all duration-300
                /* 状态切换：文字颜色 */
                ${isActive
                        ? 'text-green-600'
                        : 'text-gray-400 hover:text-gray-600'}
              `}
                >
                  {/* 标签文字：字号保持 14px，增加 tracking-widest (字间距) 让两个字更有撑开感 */}
                  <span className={`
                text-sm tracking-[0.2em] block text-center transition-all duration-300
                ${isActive ? 'font-bold scale-105' : 'font-medium'}
              `}>
                {tab.label}
              </span>

                  {/* 底部指示线：宽度缩短，只在文字正下方，更显精致 */}
                  <div className={`
                absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] rounded-t-full transition-all duration-300
                ${isActive
                      ? 'w-8 bg-green-600 opacity-100'
                      : 'w-0 bg-gray-200 opacity-0 group-hover:w-4 group-hover:opacity-100'}
              `} />
                </button>
            );
          })}
        </div>
      </div>
  );
}