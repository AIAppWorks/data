import { useState } from 'react';

const TABS = [
  { id: 'download', label: '下载', icon: '📥' },
  { id: 'embed', label: '嵌入', icon: '📋' },
];

export default function PublishTabs({ activeTab, onTabChange }) {
  return (
    <div className="grid grid-cols-2 gap-2 mb-4">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onTabChange(tab.id)}
          className={`
            group px-0 py-1 text-sm font-medium transition-all rounded-md 
            ${activeTab === tab.id
              ? 'bg-blue-300 border-blue-600 text-white shadow-sm'
              : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400'}
          `}
        >
          <div className="flex items-center justify-center gap-1">
            <span className="flex-shrink-0 text-sm leading-none">
              {tab.icon}
            </span>
            <span className="truncate text-xs">
              {tab.label}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}
