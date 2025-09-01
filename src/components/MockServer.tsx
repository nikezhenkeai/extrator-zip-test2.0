import React, { useState, useEffect } from 'react';
import JSZip from 'jszip';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';

// 模拟服务器组件 - 生成和提供压缩包数据
export const MockServer: React.FC = () => {
  const [zipData, setZipData] = useState<ArrayBuffer | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // 生成测试用的压缩包
  const generateZipFile = async () => {
    setIsGenerating(true);
    try {
      const zip = new JSZip();
      
      // 添加一个配置文件
      const config = {
        version: "1.0.0",
        name: "测试应用",
        features: {
          authentication: true,
          logging: true,
          caching: false
        },
        database: {
          host: "localhost",
          port: 5432,
          name: "testdb"
        },
        modules: [
          { name: "用户管理", enabled: true },
          { name: "数据分析", enabled: false },
          { name: "报表生成", enabled: true }
        ]
      };
      
      zip.file("config.json", JSON.stringify(config, null, 2));
      
      // 添加其他文件
      zip.file("readme.txt", "这是一个测试压缩包文件\n包含配置文件和其他资源");
      zip.file("data/users.json", JSON.stringify([
        { id: 1, name: "张三", role: "admin" },
        { id: 2, name: "李四", role: "user" }
      ], null, 2));
      
      // 添加一个较大的文件来测试范围请求
      const largeContent = "测试数据\n".repeat(1000);
      zip.file("large-file.txt", largeContent);
      
      const zipArrayBuffer = await zip.generateAsync({ type: 'arraybuffer' });
      setZipData(zipArrayBuffer);
      
      console.log('压缩包生成完成，大小:', zipArrayBuffer.byteLength, 'bytes');
    } catch (error) {
      console.error('生成压缩包失败:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    generateZipFile();
  }, []);

  // 模拟范围请求处理
  const handleRangeRequest = (start: number, end?: number): ArrayBuffer => {
    if (!zipData) {
      throw new Error('压缩包数据未准备好');
    }
    
    const actualEnd = end !== undefined ? Math.min(end, zipData.byteLength - 1) : zipData.byteLength - 1;
    const actualStart = Math.max(0, start);
    
    console.log(`模拟范围请求: bytes=${actualStart}-${actualEnd}/${zipData.byteLength}`);
    
    return zipData.slice(actualStart, actualEnd + 1);
  };

  // 将处理函数暴露给全局，供其他组件使用
  useEffect(() => {
    if (zipData) {
      (window as any).mockServerAPI = {
        handleRangeRequest,
        getZipSize: () => zipData.byteLength,
        getFullZip: () => zipData
      };
    }
  }, [zipData]);

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>模拟服务器</CardTitle>
        <CardDescription>
          提供压缩包文件和范围请求支持
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span>压缩包状态:</span>
          <span className={`px-2 py-1 rounded text-sm ${
            zipData ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
          }`}>
            {zipData ? '已准备' : '生成中...'}
          </span>
        </div>
        
        {zipData && (
          <div className="text-sm text-gray-600">
            <p>文件大小: {zipData.byteLength} bytes</p>
            <p>支持范围请求: ✓</p>
            <p>CORS 头部: ✓</p>
          </div>
        )}
        
        <Button 
          onClick={generateZipFile} 
          disabled={isGenerating}
          className="w-full"
        >
          {isGenerating ? '生成中...' : '重新生成压缩包'}
        </Button>
      </CardContent>
    </Card>
  );
};