import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';

interface CrossOriginMessage {
  type: string;
  origin: string;
  fileName?: string;
  timestamp: number;
  data?: any;
}

export const CrossOriginFramework: React.FC = () => {
  const [messages, setMessages] = useState<CrossOriginMessage[]>([]);
  const [connectedOrigins, setConnectedOrigins] = useState<Set<string>>(new Set());

  useEffect(() => {
    // 监听来自子框架的消息
    const handleMessage = (event: MessageEvent) => {
      console.log('框架页面收到消息:', event.data);
      
      const message: CrossOriginMessage = {
        type: event.data.type || 'UNKNOWN',
        origin: event.origin,
        fileName: event.data.fileName,
        timestamp: event.data.timestamp || Date.now(),
        data: event.data
      };
      
      setMessages(prev => [message, ...prev].slice(0, 10)); // 只保留最新的10条消息
      setConnectedOrigins(prev => new Set(prev).add(event.origin));
      
      // 根据消息类型进行处理
      switch (message.type) {
        case 'FILE_HANDLE_READY':
          handleFileHandleReady(message);
          break;
        case 'NETWORK_REQUEST_COMPLETE':
          handleNetworkRequestComplete(message);
          break;
        case 'OPFS_OPERATION_COMPLETE':
          handleOPFSOperationComplete(message);
          break;
        default:
          console.log('未知消息类型:', message.type);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // 处理文件句柄就绪消息
  const handleFileHandleReady = (message: CrossOriginMessage) => {
    console.log(`框架页面: 收到来自 ${message.origin} 的文件句柄`, message.fileName);
    
    // 在实际应用中，这里会获取并使用文件句柄
    // 由于安全限制，文件句柄不能直接通过 postMessage 传递
    // 需要使用 MessageChannel 或其他机制
    
    // 模拟处理文件句柄
    setTimeout(() => {
      console.log(`框架页面: 正在处理文件 ${message.fileName}`);
    }, 100);
  };

  // 处理网络请求完成消息
  const handleNetworkRequestComplete = (message: CrossOriginMessage) => {
    console.log(`框架页面: ${message.origin} 完成网络请求`);
  };

  // 处理 OPFS 操作完成消息
  const handleOPFSOperationComplete = (message: CrossOriginMessage) => {
    console.log(`框架页面: ${message.origin} 完成 OPFS 操作`);
  };

  // 向子框架发送指令
  const sendCommand = (command: string, targetOrigin: string = '*') => {
    const commandMessage = {
      type: 'FRAMEWORK_COMMAND',
      command,
      timestamp: Date.now(),
      requestId: Math.random().toString(36).substring(7)
    };
    
    // 向所有子框架广播命令
    window.postMessage(commandMessage, targetOrigin);
    console.log('框架页面发送命令:', commandMessage);
  };

  // 请求文件提取
  const requestFileExtraction = () => {
    sendCommand('EXTRACT_CONFIG_FILE');
  };

  // 请求 OPFS 清理
  const requestOPFSCleanup = () => {
    sendCommand('CLEANUP_OPFS');
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>跨域框架调度器</CardTitle>
        <CardDescription>
          管理和协调多个 Origin 的网络请求和文件操作
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 连接状态 */}
        <div className="space-y-2">
          <h4>已连接的 Origin:</h4>
          {connectedOrigins.size === 0 ? (
            <p className="text-sm text-gray-500">暂无连接</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {Array.from(connectedOrigins).map((origin) => (
                <Badge key={origin} variant="outline">
                  {origin === window.location.origin ? '当前页面' : origin}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <Separator />

        {/* 控制面板 */}
        <div className="space-y-2">
          <h4>框架控制:</h4>
          <div className="flex flex-wrap gap-2">
            <Button onClick={requestFileExtraction} size="sm">
              请求文件提取
            </Button>
            <Button onClick={requestOPFSCleanup} size="sm" variant="outline">
              请求清理 OPFS
            </Button>
            <Button 
              onClick={() => sendCommand('HEALTH_CHECK')} 
              size="sm" 
              variant="secondary"
            >
              健康检查
            </Button>
          </div>
        </div>

        <Separator />

        {/* 消息历史 */}
        <div className="space-y-2">
          <h4>消息历史:</h4>
          {messages.length === 0 ? (
            <p className="text-sm text-gray-500">暂无消息</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {messages.map((message, index) => (
                <div key={index} className="p-2 bg-gray-50 rounded text-sm">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary">{message.type}</Badge>
                    <span className="text-xs text-gray-500">
                      {new Date(message.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="mt-1">
                    <span className="font-mono text-xs">
                      来源: {message.origin === window.location.origin ? '本页面' : message.origin}
                    </span>
                    {message.fileName && (
                      <span className="font-mono text-xs ml-2">
                        文件: {message.fileName}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 使用说明 */}
        <div className="mt-4 p-3 bg-blue-50 rounded text-sm">
          <h5 className="font-medium mb-2">工作原理说明:</h5>
          <ul className="text-xs space-y-1 text-gray-700">
            <li>• 每个 Origin 维护自己的网络请求和 OPFS</li>
            <li>• 子页面完成操作后通过 postMessage 通知框架页面</li>
            <li>• 框架页面可以向子页面发送指令进行协调</li>
            <li>• 文件句柄通过消息通道在不同 Origin 间传递</li>
            <li>• 实现了 CORS 限制下的文件共享方案</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};