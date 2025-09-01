import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';

export const RealServerDemo: React.FC = () => {
  const [serverUrl, setServerUrl] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connected' | 'error'>('disconnected');
  const [serverInfo, setServerInfo] = useState<any>(null);
  const [log, setLog] = useState<string[]>([]);

  const addLog = (message: string) => {
    setLog(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
    console.log(`[RealServer] ${message}`);
  };

  // 连接到真实服务器
  const connectToServer = async () => {
    if (!serverUrl.trim()) {
      addLog('请输入有效的服务器地址');
      return;
    }

    setIsConnecting(true);
    setConnectionStatus('disconnected');
    
    try {
      addLog(`尝试连接到服务器: ${serverUrl}`);
      
      // 测试服务器连接
      const response = await fetch(serverUrl, {
        method: 'HEAD',
        headers: {
          'Range': 'bytes=0-0'
        }
      });
      
      addLog(`服务器响应: ${response.status} ${response.statusText}`);
      
      // 检查是否支持范围请求
      const acceptRanges = response.headers.get('accept-ranges');
      const supportsRange = acceptRanges === 'bytes';
      
      addLog(`Range 请求支持: ${supportsRange ? '✓' : '✗'}`);
      
      // 获取文件大小
      const contentLength = response.headers.get('content-length');
      addLog(`文件大小: ${contentLength} bytes`);
      
      // 测试范围请求
      if (supportsRange) {
        const rangeResponse = await fetch(serverUrl, {
          headers: {
            'Range': 'bytes=0-1023'
          }
        });
        
        if (rangeResponse.status === 206) {
          addLog('✓ 范围请求测试成功');
          const contentRange = rangeResponse.headers.get('content-range');
          addLog(`Content-Range: ${contentRange}`);
        } else {
          addLog('⚠ 范围请求测试失败');
        }
      }
      
      setServerInfo({
        url: serverUrl,
        status: response.status,
        supportsRange,
        fileSize: contentLength,
        headers: Object.fromEntries(response.headers.entries())
      });
      
      setConnectionStatus('connected');
      addLog('✓ 服务器连接成功');
      
      // 暴露真实服务器 API
      (window as any).realServerAPI = {
        getZipUrl: () => serverUrl,
        getZipSize: () => parseInt(contentLength || '0'),
        testRangeRequest: async (start: number, end?: number) => {
          const headers: HeadersInit = {};
          if (end !== undefined) {
            headers['Range'] = `bytes=${start}-${end}`;
          } else {
            headers['Range'] = `bytes=${start}-`;
          }
          
          const response = await fetch(serverUrl, { headers });
          return {
            status: response.status,
            size: response.headers.get('content-length'),
            range: response.headers.get('content-range'),
            data: await response.arrayBuffer()
          };
        }
      };
      
    } catch (error) {
      setConnectionStatus('error');
      addLog(`连接失败: ${(error as Error).message}`);
      console.error('Real server connection error:', error);
    } finally {
      setIsConnecting(false);
    }
  };

  // 断开连接
  const disconnect = () => {
    setConnectionStatus('disconnected');
    setServerInfo(null);
    delete (window as any).realServerAPI;
    addLog('已断开服务器连接');
  };

  // 生成 Node.js 服务器代码
  const generateServerCode = () => {
    return `// Node.js ZIP 服务器示例代码
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const ZIP_FILE = './test.zip'; // 您的 ZIP 文件路径

const server = http.createServer((req, res) => {
  // 设置 CORS 头部
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
  res.setHeader('Access-Control-Expose-Headers', 'Accept-Ranges, Content-Length, Content-Range');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.url !== '/download.zip') {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  try {
    const stat = fs.statSync(ZIP_FILE);
    const fileSize = stat.size;
    
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', 'application/zip');

    const range = req.headers.range;
    
    if (range) {
      // 解析 Range 头部
      const rangeMatch = range.match(/bytes=([0-9]*)-([0-9]*)/);
      if (rangeMatch) {
        const start = parseInt(rangeMatch[1]) || 0;
        const end = parseInt(rangeMatch[2]) || fileSize - 1;
        const chunkSize = end - start + 1;

        res.writeHead(206, {
          'Content-Range': \`bytes \${start}-\${end}/\${fileSize}\`,
          'Content-Length': chunkSize
        });

        const stream = fs.createReadStream(ZIP_FILE, { start, end });
        stream.pipe(res);
      }
    } else {
      // 返回完整文件
      res.writeHead(200, {
        'Content-Length': fileSize
      });
      
      fs.createReadStream(ZIP_FILE).pipe(res);
    }
  } catch (error) {
    res.writeHead(500);
    res.end('Internal Server Error');
  }
});

server.listen(PORT, () => {
  console.log(\`服务器运行在 http://localhost:\${PORT}\`);
  console.log(\`ZIP 文件地址: http://localhost:\${PORT}/download.zip\`);
});

// 使用方法:
// 1. 保存此代码为 server.js
// 2. 确保有 test.zip 文件在同目录
// 3. 运行: node server.js
// 4. 在应用中使用: http://localhost:3000/download.zip`;
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>真实服务器连接</CardTitle>
        <CardDescription>
          连接到真实的 HTTP 服务器测试范围请求功能
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 连接配置 */}
        <div className="space-y-2">
          <label>服务器地址:</label>
          <div className="flex gap-2">
            <Input
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="http://localhost:3000/download.zip"
              disabled={connectionStatus === 'connected'}
            />
            <Button 
              onClick={connectToServer}
              disabled={isConnecting || connectionStatus === 'connected'}
            >
              {isConnecting ? '连接中...' : '连接'}
            </Button>
            {connectionStatus === 'connected' && (
              <Button onClick={disconnect} variant="outline">
                断开
              </Button>
            )}
          </div>
        </div>

        {/* 连接状态 */}
        <div className="flex items-center justify-between">
          <span>连接状态:</span>
          <Badge variant={
            connectionStatus === 'connected' ? 'default' : 
            connectionStatus === 'error' ? 'destructive' : 'outline'
          }>
            {connectionStatus === 'connected' ? '已连接' : 
             connectionStatus === 'error' ? '连接失败' : '未连接'}
          </Badge>
        </div>

        {/* 服务器信息 */}
        {serverInfo && (
          <div className="space-y-2">
            <h4>服务器信息:</h4>
            <div className="bg-gray-50 p-3 rounded text-sm space-y-1">
              <div><strong>URL:</strong> {serverInfo.url}</div>
              <div><strong>状态:</strong> {serverInfo.status}</div>
              <div><strong>文件大小:</strong> {serverInfo.fileSize} bytes</div>
              <div><strong>Range 支持:</strong> {serverInfo.supportsRange ? '✓' : '✗'}</div>
            </div>
          </div>
        )}

        {/* 示例服务器代码 */}
        <div className="space-y-2">
          <h4>Node.js 服务器示例代码:</h4>
          <Textarea
            value={generateServerCode()}
            readOnly
            className="h-64 font-mono text-xs"
          />
          <Alert>
            <AlertDescription>
              将上面的代码保存为 server.js，准备一个 ZIP 文件，然后运行 <code>node server.js</code> 启动服务器。
            </AlertDescription>
          </Alert>
        </div>

        {/* 操作日志 */}
        {log.length > 0 && (
          <div className="space-y-2">
            <h4>连接日志:</h4>
            <div className="bg-black text-green-400 p-3 rounded font-mono text-xs max-h-32 overflow-y-auto">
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