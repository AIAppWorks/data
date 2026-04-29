import React from 'react';
import { Outlet } from 'react-router-dom';
import AppHeader from './AppHeader';

/**
 * 统一布局：头部（Logo + 数据准备/洞察/可视化/营销 + 用户） + 子路由内容
 */
export default function Layout() {
  return (
    <div className="h-screen min-h-0 flex flex-col bg-gray-50">
      <AppHeader />
      <div className="flex-1 min-h-0 flex flex-col overflow-auto">
        <Outlet />
      </div>
    </div>
  );
}
