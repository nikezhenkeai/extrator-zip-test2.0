import React, { useState, useEffect } from 'react';
import JSZip from 'jszip';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';

export const LocalServer: React.FC = () => {
  const [serverStatus, setServerStatus] = useState<'stopped' | 'starting' | 'running' | 'error'>('stopped');
  const [serverUrl, setServerUrl] = useState<string>('');
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const addLog = (message: string) => {
    setLog(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
    console.log(`[LocalServer] ${message}`);
  };

  // 生成 ZIP 文件
  const generateZipFile = async (): Promise<Blob> => {
    addLog('开始生成 ZIP 文件...');
    
    const zip = new JSZip();
    
    // 添加配置文件
    const config = {
      version: "2.1.0",
      name: "远程配置系统",
      description: "用于演示范围请求和跨域文件共享的配置文件",
      environment: "production",
      features: {
        authentication: true,
        logging: true,
        caching: true,
        analytics: false,
        notifications: true
      },
      database: {
        host: "db.example.com",
        port: 5432,
        name: "prod_db",
        ssl: true,
        connectionPool: {
          min: 5,
          max: 20,
          idleTimeout: 30000
        }
      },
      api: {
        baseUrl: "https://api.example.com",
        version: "v2",
        timeout: 10000,
        retries: 3
      },
      modules: [
        { 
          name: "用户管理", 
          enabled: true, 
          version: "1.2.3",
          config: { maxUsers: 10000, sessionTimeout: 3600 }
        },
        { 
          name: "数据分析", 
          enabled: true, 
          version: "2.0.1",
          config: { batchSize: 1000, reportInterval: 3600 }
        },
        { 
          name: "报表生成", 
          enabled: true, 
          version: "1.5.0",
          config: { formats: ["pdf", "excel", "csv"], maxRows: 50000 }
        },
        { 
          name: "邮件服务", 
          enabled: false, 
          version: "1.0.2",
          config: { smtp: "smtp.example.com", port: 587 }
        }
      ],
      security: {
        encryption: "AES-256",
        tokenExpiry: 86400,
        passwordPolicy: {
          minLength: 8,
          requireUppercase: true,
          requireNumbers: true,
          requireSpecialChars: true
        }
      },
      monitoring: {
        enabled: true,
        metrics: ["cpu", "memory", "disk", "network"],
        alertThresholds: {
          cpu: 80,
          memory: 85,
          disk: 90
        }
      }
    };
    
    zip.file("config.json", JSON.stringify(config, null, 2));
    
    // 添加用户数据
    const users = [
      { id: 1, name: "张三", email: "zhangsan@example.com", role: "admin", active: true },
      { id: 2, name: "李四", email: "lisi@example.com", role: "user", active: true },
      { id: 3, name: "王五", email: "wangwu@example.com", role: "moderator", active: false },
      { id: 4, name: "赵六", email: "zhaoliu@example.com", role: "user", active: true }
    ];
    zip.file("data/users.json", JSON.stringify(users, null, 2));
    
    // 添加系统设置
    const settings = {
      theme: "dark",
      language: "zh-CN",
      timezone: "Asia/Shanghai",
      dateFormat: "YYYY-MM-DD",
      currency: "CNY",
      notifications: {
        email: true,
        push: false,
        sms: true
      }
    };
    zip.file("data/settings.json", JSON.stringify(settings, null, 2));
    
    // 添加文档文件
    const readme = `# 配置文件说明

这是一个用于演示 JSZip + 范围请求方案的测试压缩包。

## 文件结构

- config.json: 主要的应用配置文件
- data/users.json: 用户数据
- data/settings.json: 系统设置
- docs/api.md: API 文档
- logs/: 日志文件目录

## 使用方法

1. 使用范围请求获取特定文件
2. 通过 JSZip 解压文件内容
3. 将文件保存到 OPFS 中
4. 通过跨域通信共享文件句柄

## 更新时间

${new Date().toISOString()}
`;
    zip.file("README.md", readme);
    
    // 添加 API 文档
    const apiDoc = `# API 文档

## 认证接口

### POST /auth/login
用户登录接口

请求参数:
- username: 用户名
- password: 密码

响应:
- token: 访问令牌
- expires: 过期时间

### POST /auth/logout
用户登出接口

## 用户管理

### GET /users
获取用户列表

### POST /users
创建新用户

### PUT /users/{id}
更新用户信息

### DELETE /users/{id}
删除用户

## 配置管理

### GET /config
获取配置信息

### PUT /config
更新配置
`;
    zip.file("docs/api.md", apiDoc);
    
    // 添加一些模拟日志文件
    const logContent = Array.from({ length: 100 }, (_, i) => 
      `[${new Date(Date.now() - i * 60000).toISOString()}] INFO: 系统运行正常 - 事件 ${i + 1}`
    ).join('\n');
    zip.file("logs/app.log", logContent);
    
    const blob = await zip.generateAsync({ type: 'blob' });
    addLog(`ZIP 文件生成完成，大小: ${blob.size} bytes`);
    
    return blob;
  };

  // 注册 Service Worker
  const registerServiceWorker = async () => {
    if (!('serviceWorker' in navigator)) {
      throw new Error('Service Worker 不受支持');
    }

    const swCode = `
// Service Worker for local ZIP file server
const CACHE_NAME = 'zip-server-v1';
let zipData = null;

self.addEventListener('install', (event) => {
  console.log('Service Worker 安装中...');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker 激活');
  event.waitUntil(clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data.type === 'SET_ZIP_DATA') {
    zipData = event.data.data;
    console.log('ZIP 数据已设置，大小:', zipData.byteLength);
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // 只处理我们的本地 ZIP 服务器请求
  if (url.pathname === '/api/download.zip') {
    event.respondWith(handleZipRequest(event.request));
  }
});

async function handleZipRequest(request) {
  if (!zipData) {
    return new Response('ZIP file not ready', { status: 404 });
  }

  const range = request.headers.get('range');
  const headers = {
    'Content-Type': 'application/zip',
    'Content-Length': zipData.byteLength.toString(),
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range, Content-Type',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Length, Content-Range'
  };

  if (range) {
    // 解析 Range 头
    const rangeMatch = range.match(/bytes=([0-9]*)-([0-9]*)/);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1]) || 0;
      const end = parseInt(rangeMatch[2]) || zipData.byteLength - 1;
      const length = end - start + 1;
      
      headers['Content-Range'] = \`bytes \${start}-\${end}/\${zipData.byteLength}\`;
      headers['Content-Length'] = length.toString();
      
      const slice = zipData.slice(start, end + 1);
      return new Response(slice, {
        status: 206,
        headers: headers
      });
    }
  }

  return new Response(zipData, {
    status: 200,
    headers: headers
  });
}
`;

    const swBlob = new Blob([swCode], { type: 'application/javascript' });
    const swUrl = URL.createObjectURL(swBlob);
    
    const registration = await navigator.serviceWorker.register(swUrl);
    addLog('Service Worker 注册成功');
    
    return registration;
  };

  // 启动本地服务器
  const startServer = async () => {
    setServerStatus('starting');
    addLog('正在启动本地服务器...');
    
    try {
      // 生成 ZIP 文件
      const zipBlob = await generateZipFile();
      setZipBlob(zipBlob);
      
      // 注册 Service Worker
      const registration = await registerServiceWorker();
      
      // 等待 Service Worker 激活
      await new Promise((resolve) => {
        if (registration.active) {
          resolve(undefined);
        } else {
          registration.addEventListener('statechange', () => {
            if (registration.active) {
              resolve(undefined);
            }
          });
        }
      });
      
      // 将 ZIP 数据发送给 Service Worker
      const arrayBuffer = await zipBlob.arrayBuffer();
      navigator.serviceWorker.controller?.postMessage({
        type: 'SET_ZIP_DATA',
        data: arrayBuffer
      });
      
      const baseUrl = window.location.origin;
      const zipUrl = `${baseUrl}/api/download.zip`;
      setServerUrl(zipUrl);
      setServerStatus('running');
      
      addLog(`本地服务器启动成功`);
      addLog(`ZIP 文件地址: ${zipUrl}`);
      addLog('支持 HTTP Range 请求');
      
      // 暴露全局 API
      (window as any).localServerAPI = {
        getZipUrl: () => zipUrl,
        getZipSize: () => zipBlob.size,
        testRangeRequest: async (start: number, end?: number) => {
          const headers: HeadersInit = {};
          if (end !== undefined) {
            headers['Range'] = `bytes=${start}-${end}`;
          } else {
            headers['Range'] = `bytes=${start}-`;
          }
          
          const response = await fetch(zipUrl, { headers });
          return {
            status: response.status,
            size: response.headers.get('content-length'),
            range: response.headers.get('content-range'),
            data: await response.arrayBuffer()
          };
        }
      };
      
    } catch (error) {
      setServerStatus('error');
      addLog(`启动失败: ${(error as Error).message}`);
      console.error('Local server error:', error);
    }
  };

  // 停止服务器
  const stopServer = async () => {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        await registration.unregister();
      }
      
      setServerStatus('stopped');
      setServerUrl('');
      addLog('本地服务器已停止');
      
      // 清理全局 API
      delete (window as any).localServerAPI;
      
    } catch (error) {
      addLog(`停止失败: ${(error as Error).message}`);
    }
  };

  // 测试服务器
  const testServer = async () => {
    if (!serverUrl) return;
    
    try {
      addLog('测试服务器连接...');
      
      // 测试普通请求
      const response1 = await fetch(serverUrl);
      addLog(`普通请求: ${response1.status} ${response1.statusText}`);
      
      // 测试范围请求
      const response2 = await fetch(serverUrl, {
        headers: { 'Range': 'bytes=0-1023' }
      });
      addLog(`范围请求: ${response2.status} ${response2.statusText}`);
      addLog(`Content-Range: ${response2.headers.get('content-range')}`);
      
      addLog('服务器测试完成');
      
    } catch (error) {
      addLog(`测试失败: ${(error as Error).message}`);
    }
  };

  const getStatusBadge = () => {
    switch (serverStatus) {
      case 'running':
        return <Badge className="bg-green-100 text-green-800">运行中</Badge>;
      case 'starting':
        return <Badge className="bg-yellow-100 text-yellow-800">启动中</Badge>;
      case 'error':
        return <Badge variant="destructive">错误</Badge>;
      default:
        return <Badge variant="outline">已停止</Badge>;
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>本地 ZIP 服务器</CardTitle>
        <CardDescription>
          使用 Service Worker 搭建支持范围请求的本地 HTTP 服务器
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 服务器状态 */}
        <div className="flex items-center justify-between">
          <span>服务器状态:</span>
          {getStatusBadge()}
        </div>
        
        {serverUrl && (
          <div className="space-y-2">
            <div className="text-sm">
              <strong>服务器地址:</strong>
              <code className="ml-2 px-2 py-1 bg-gray-100 rounded text-xs">
                {serverUrl}
              </code>
            </div>
            {zipBlob && (
              <div className="text-sm text-gray-600">
                ZIP 文件大小: {zipBlob.size} bytes
              </div>
            )}
          </div>
        )}
        
        {/* 控制按钮 */}
        <div className="flex gap-2">
          <Button 
            onClick={startServer}
            disabled={serverStatus === 'starting' || serverStatus === 'running'}
          >
            {serverStatus === 'starting' ? '启动中...' : '启动服务器'}
          </Button>
          
          <Button 
            onClick={stopServer}
            disabled={serverStatus !== 'running'}
            variant="outline"
          >
            停止服务器
          </Button>
          
          <Button 
            onClick={testServer}
            disabled={serverStatus !== 'running'}
            variant="secondary"
          >
            测试服务器
          </Button>
        </div>
        
        {/* 浏览器兼容性提示 */}
        {!('serviceWorker' in navigator) && (
          <Alert>
            <AlertDescription>
              当前浏览器不支持 Service Worker，无法启动本地服务器。请使用现代浏览器如 Chrome、Firefox 或 Edge。
            </AlertDescription>
          </Alert>
        )}
        
        {/* 操作日志 */}
        {log.length > 0 && (
          <div className="space-y-2">
            <h4>服务器日志:</h4>
            <div className="bg-black text-green-400 p-3 rounded font-mono text-xs max-h-48 overflow-y-auto">
              {log.map((entry, index) => (
                <div key={index}>{entry}</div>
              ))}
            </div>
          </div>
        )}
        
        {/* 使用说明 */}
        <div className="mt-4 p-3 bg-blue-50 rounded text-sm">
          <h5 className="font-medium mb-2">使用说明:</h5>
          <ul className="text-xs space-y-1 text-gray-700">
            <li>• 点击"启动服务器"创建本地 ZIP 文件服务</li>
            <li>• 服务器支持标准的 HTTP Range 请求</li>
            <li>• 可以在"客户端操作"标签页中测试范围请求</li>
            <li>• 使用 Service Worker 技术实现，支持 CORS</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};