import React, { useState } from 'react';
import JSZip from 'jszip';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Progress } from './ui/progress';
import { Textarea } from './ui/textarea';

interface RangeRequestClientProps {
  onFileExtracted?: (filename: string, content: string) => void;
}

export const RangeRequestClient: React.FC<RangeRequestClientProps> = ({ onFileExtracted }) => {
  const [progress, setProgress] = useState(0);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedContent, setExtractedContent] = useState<string>('');
  const [log, setLog] = useState<string[]>([]);

  const addLog = (message: string) => {
    setLog(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
    console.log(message);
  };

  // 使用范围请求读取 ZIP 文件的目录信息
  const readZipDirectory = async (): Promise<JSZip> => {
    // 优先使用真实服务器，然后本地服务器，最后模拟服务器
    const realServerAPI = (window as any).realServerAPI;
    const localServerAPI = (window as any).localServerAPI;
    const mockAPI = (window as any).mockServerAPI;
    
    if (realServerAPI) {
      addLog('使用真实服务器读取 ZIP 文件...');
      
      const zipUrl = realServerAPI.getZipUrl();
      addLog(`ZIP 文件地址: ${zipUrl}`);
      
      // 首先尝试范围请求读取文件头
      addLog('执行范围请求读取文件头...');
      const headerResponse = await fetch(zipUrl, {
        headers: { 'Range': 'bytes=0-1023' }
      });
      
      if (headerResponse.status === 206) {
        addLog(`范围请求成功: ${headerResponse.status} ${headerResponse.statusText}`);
        addLog(`Content-Range: ${headerResponse.headers.get('content-range')}`);
      }
      
      // 读取完整文件进行解压
      addLog('下载完整 ZIP 文件进行解压...');
      const fullResponse = await fetch(zipUrl);
      const arrayBuffer = await fullResponse.arrayBuffer();
      
      addLog(`下载完成，文件大小: ${arrayBuffer.byteLength} bytes`);
      
      const zip = await JSZip.loadAsync(arrayBuffer);
      addLog(`ZIP 文件加载完成，包含 ${Object.keys(zip.files).length} 个文件`);
      
      return zip;
      
    } else if (localServerAPI) {
      addLog('使用本地服务器读取 ZIP 文件...');
      
      const zipUrl = localServerAPI.getZipUrl();
      addLog(`ZIP 文件地址: ${zipUrl}`);
      
      // 首先尝试范围请求读取文件头
      addLog('执行范围请求读取文件头...');
      const headerResponse = await fetch(zipUrl, {
        headers: { 'Range': 'bytes=0-1023' }
      });
      
      if (headerResponse.status === 206) {
        addLog(`范围请求成功: ${headerResponse.status} ${headerResponse.statusText}`);
        addLog(`Content-Range: ${headerResponse.headers.get('content-range')}`);
      }
      
      // 读取完整文件进行解压（在实际应用中可以优化为只读取需要的部分）
      addLog('下载完整 ZIP 文件进行解压...');
      const fullResponse = await fetch(zipUrl);
      const arrayBuffer = await fullResponse.arrayBuffer();
      
      addLog(`下载完成，文件大小: ${arrayBuffer.byteLength} bytes`);
      
      const zip = await JSZip.loadAsync(arrayBuffer);
      addLog(`ZIP 文件加载完成，包含 ${Object.keys(zip.files).length} 个文件`);
      
      return zip;
      
    } else if (mockAPI) {
      addLog('使用模拟服务器读取 ZIP 文件...');
      
      // 读取 ZIP 文件的前 1KB 来获取目录信息
      const initialChunk = mockAPI.handleRangeRequest(0, 1023);
      addLog(`读取初始数据块: ${initialChunk.byteLength} bytes`);
      
      // 读取文件末尾的中央目录
      const zipSize = mockAPI.getZipSize();
      const endChunk = mockAPI.handleRangeRequest(Math.max(0, zipSize - 1024));
      addLog(`读取末尾数据块: ${endChunk.byteLength} bytes`);
      
      // 为了简化演示，我们读取完整文件
      // 在实际应用中，您需要解析 ZIP 结构来定位文件
      const fullZip = mockAPI.getFullZip();
      const zip = await JSZip.loadAsync(fullZip);
      
      addLog(`ZIP 文件加载完成，包含 ${Object.keys(zip.files).length} 个文件`);
      return zip;
    } else {
      throw new Error('没有可用的服务器（请先连接真实服务器、启动本地服务器或使用模拟服务器）');
    }
  };

  // 提取指定文件
  const extractSpecificFile = async (filename: string = 'config.json') => {
    setIsExtracting(true);
    setProgress(0);
    setExtractedContent('');
    setLog([]);
    
    try {
      addLog('开始提取文件: ' + filename);
      setProgress(25);
      
      const zip = await readZipDirectory();
      setProgress(50);
      
      const file = zip.file(filename);
      if (!file) {
        throw new Error(`文件 ${filename} 不存在于压缩包中`);
      }
      
      addLog(`找到文件: ${filename}`);
      setProgress(75);
      
      const content = await file.async('string');
      addLog(`文件内容提取完成，大小: ${content.length} 字符`);
      
      setExtractedContent(content);
      setProgress(100);
      
      // 解析并打印配置文件结构
      if (filename.endsWith('.json')) {
        try {
          const parsed = JSON.parse(content);
          addLog('配置文件解析成功');
          console.log('配置文件完整结构:', parsed);
          
          // 递归打印对象结构
          const printStructure = (obj: any, prefix: string = '') => {
            for (const [key, value] of Object.entries(obj)) {
              if (typeof value === 'object' && value !== null) {
                console.log(`${prefix}${key}:`);
                if (Array.isArray(value)) {
                  console.log(`${prefix}  (数组, 长度: ${value.length})`);
                  value.forEach((item, index) => {
                    console.log(`${prefix}  [${index}]:`, item);
                  });
                } else {
                  printStructure(value, prefix + '  ');
                }
              } else {
                console.log(`${prefix}${key}:`, value);
              }
            }
          };
          
          console.log('=== 配置文件结构详细信息 ===');
          printStructure(parsed);
          
        } catch (parseError) {
          addLog('JSON 解析失败: ' + parseError);
        }
      }
      
      onFileExtracted?.(filename, content);
      addLog('文件提取完成！');
      
    } catch (error) {
      addLog('提取失败: ' + (error as Error).message);
      console.error('文件提取错误:', error);
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>范围请求客户端</CardTitle>
        <CardDescription>
          使用范围请求从压缩包中提取指定文件
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          <Button 
            onClick={() => extractSpecificFile('config.json')}
            disabled={isExtracting}
            className="flex-1"
          >
            {isExtracting ? '提取中...' : '提取配置文件'}
          </Button>
          <Button 
            onClick={() => extractSpecificFile('data/users.json')}
            disabled={isExtracting}
            variant="outline"
          >
            提取用户数据
          </Button>
          <Button 
            onClick={() => {
              const opfsAPI = (window as any).opfsAPI;
              if (opfsAPI && opfsAPI.extractZip) {
                opfsAPI.extractZip();
              } else {
                addLog('❌ OPFS 解压功能不可用');
              }
            }}
            disabled={isExtracting}
            variant="secondary"
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            📦 解压整个ZIP
          </Button>
        </div>
        
        {isExtracting && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-gray-600">
              进度: {progress}%
            </p>
          </div>
        )}
        
        {extractedContent && (
          <div className="space-y-2">
            <h4>提取的文件内容:</h4>
            <Textarea 
              value={extractedContent}
              readOnly
              className="h-32 font-mono text-sm"
            />
          </div>
        )}
        
        {log.length > 0 && (
          <div className="space-y-2">
            <h4>操作日志:</h4>
            <div className="bg-gray-50 p-3 rounded text-xs font-mono max-h-32 overflow-y-auto">
              {log.map((entry, index) => (
                <div key={index}>{entry}</div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};