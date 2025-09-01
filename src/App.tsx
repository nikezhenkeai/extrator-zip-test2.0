import React from 'react';
import { PageA } from './components/PageA';

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-full mx-auto">
        {/* 主页面内容 */}
        <PageA />
      </div>
    </div>
  );
}