import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { Alert, AlertDescription } from './ui/alert';

export const ArchitectureDoc: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* 系统架构概述 */}
      <Card>
        <CardHeader>
          <CardTitle>跨域ZIP提取系统架构</CardTitle>
          <CardDescription>
            基于iframe + PostMessage + 智能范围请求的两页面通信架构
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4>页面A - 主控制页面</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">用户界面</Badge>
                  <span className="text-sm">操作控制和结果展示</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">iframe管理</Badge>
                  <span className="text-sm">嵌入和管理B页面</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">消息通信</Badge>
                  <span className="text-sm">跨域指令传递</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">数据展示</Badge>
                  <span className="text-sm">文件内容和日志显示</span>
                </div>
              </div>
            </div>
            
            <div className="space-y-3">
              <h4>页面B - ZIP服务器</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-green-50 text-green-700">ZIP解析引擎</Badge>
                  <span className="text-sm">中央目录分析</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-green-50 text-green-700">范围请求</Badge>
                  <span className="text-sm">智能文件提取</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-green-50 text-green-700">文件处理</Badge>
                  <span className="text-sm">解压和格式化</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-green-50 text-green-700">消息响应</Badge>
                  <span className="text-sm">处理A页面指令</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 通信流程 */}
      <Card>
        <CardHeader>
          <CardTitle>跨域通信流程</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              {
                step: 1,
                from: "页面A",
                to: "页面B",
                action: "iframe加载完成",
                message: "发送初始化消息",
                description: "建立通信连接，确认B页面就绪"
              },
              {
                step: 2,
                from: "页面A",
                to: "页面B", 
                action: "用户点击分析",
                message: "{ type: 'analyzeZip' }",
                description: "请求分析ZIP文件结构"
              },
              {
                step: 3,
                from: "页面B",
                to: "页面A",
                action: "分析完成",
                message: "{ type: 'zipAnalyzed', data: {...} }",
                description: "返回ZIP文件列表和结构信息"
              },
              {
                step: 4,
                from: "页面A",
                to: "页面B",
                action: "用户选择文件",
                message: "{ type: 'extractFile', data: {filename} }",
                description: "请求提取特定文件"
              },
              {
                step: 5,
                from: "页面B",
                to: "页面A",
                action: "文件提取完成",
                message: "{ type: 'fileExtracted', data: {...} }",
                description: "返回提取的文件内容"
              }
            ].map((item, index) => (
              <div key={index} className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-800 rounded-full flex items-center justify-center text-sm font-medium">
                  {item.step}
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={item.from === '页面A' ? 'default' : 'secondary'}>
                      {item.from}
                    </Badge>
                    <span className="text-sm text-gray-500">→</span>
                    <Badge variant={item.to === '页面B' ? 'secondary' : 'default'}>
                      {item.to}
                    </Badge>
                    <span className="text-sm font-medium">{item.action}</span>
                  </div>
                  <p className="text-sm text-gray-600">{item.description}</p>
                  <code className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                    {item.message}
                  </code>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 智能范围请求原理 */}
      <Card>
        <CardHeader>
          <CardTitle>智能ZIP范围请求原理</CardTitle>
          <CardDescription>
            在B页面中实现的高效文件提取机制
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4>ZIP文件结构</h4>
              <div className="bg-gray-50 p-3 rounded font-mono text-xs">
                <div className="text-gray-600">[本地文件头1 + 文件数据1]</div>
                <div className="text-gray-600">[本地文件头2 + 文件数据2]</div>
                <div className="text-gray-600">...</div>
                <div className="text-blue-600">[中央目录条目1]</div>
                <div className="text-blue-600">[中央目录条目2]</div>
                <div className="text-red-600">[EOCD记录] ← 文件末尾</div>
              </div>
            </div>
            <div className="space-y-3">
              <h4>提取步骤</h4>
              <ol className="text-sm space-y-1 text-gray-600">
                <li>1. 读取ZIP末尾1KB查找EOCD</li>
                <li>2. 解析EOCD获取中央目录位置</li>
                <li>3. 范围请求读取中央目录</li>
                <li>4. 解析每个文件的位置信息</li>
                <li>5. 按需范围请求特定文件</li>
                <li>6. 解压并返回文件内容</li>
              </ol>
            </div>
          </div>
          
          <Alert>
            <AlertDescription>
              <strong>效率提升:</strong> 对于100MB的ZIP文件，传统方法需要下载完整文件，
              而智能范围请求只需要下载中央目录(~1KB)和目标文件数据，节省99%+的带宽。
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* 技术优势 */}
      <Card>
        <CardHeader>
          <CardTitle>技术优势与应用场景</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4>技术优势</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• <strong>跨域安全:</strong> iframe隔离确保安全边界</li>
                <li>• <strong>按需加载:</strong> 只下载需要的文件部分</li>
                <li>• <strong>高效通信:</strong> PostMessage API标准化通信</li>
                <li>• <strong>模块化:</strong> A页面UI与B页面服务分离</li>
                <li>• <strong>可扩展:</strong> 支持多种文件格式处理</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h4>应用场景</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• <strong>微前端:</strong> 跨域模块资源加载</li>
                <li>• <strong>配置管理:</strong> 远程配置文件提取</li>
                <li>• <strong>资源优化:</strong> 大型应用按需加载</li>
                <li>• <strong>第三方集成:</strong> 安全的服务嵌入</li>
                <li>• <strong>离线缓存:</strong> 选择性资源缓存</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 浏览器兼容性 */}
      <Card>
        <CardHeader>
          <CardTitle>浏览器兼容性</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-3 border rounded">
                <h5 className="font-medium mb-2">Chrome/Edge</h5>
                <Badge variant="default">完全支持</Badge>
                <p className="text-xs text-gray-600 mt-1">PostMessage + DecompressionStream</p>
              </div>
              <div className="text-center p-3 border rounded">
                <h5 className="font-medium mb-2">Firefox</h5>
                <Badge variant="default">完全支持</Badge>
                <p className="text-xs text-gray-600 mt-1">全功能支持</p>
              </div>
              <div className="text-center p-3 border rounded">
                <h5 className="font-medium mb-2">Safari</h5>
                <Badge variant="secondary">良好支持</Badge>
                <p className="text-xs text-gray-600 mt-1">需要HTTPS环境</p>
              </div>
            </div>
            
            <Alert>
              <AlertDescription>
                <strong>最佳实践:</strong> iframe和PostMessage是Web标准API，
                具有优秀的浏览器兼容性。智能范围请求需要现代浏览器的DecompressionStream支持。
              </AlertDescription>
            </Alert>
          </div>
        </CardContent>
      </Card>

      {/* 安全性考虑 */}
      <Card>
        <CardHeader>
          <CardTitle>安全性考虑</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4>安全机制</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• iframe沙箱隔离不同域的代码执行</li>
                <li>• PostMessage消息来源验证</li>
                <li>• 限制可访问的文件类型和大小</li>
                <li>• HTTPS传输加密保护</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h4>注意事项</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• 验证消息来源和格式</li>
                <li>• 实施适当的访问控制</li>
                <li>• 处理恶意ZIP文件结构</li>
                <li>• 限制资源使用和超时</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};