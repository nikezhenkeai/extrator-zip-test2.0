import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { Alert, AlertDescription } from './ui/alert';

export const TechnicalDocumentation: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* 技术架构概述 */}
      <Card>
        <CardHeader>
          <CardTitle>技术架构概述</CardTitle>
          <CardDescription>
            基于 JSZip + 范围请求 + OPFS 的跨域文件共享方案
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4>核心组件</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">MockServer</Badge>
                  <span className="text-sm">模拟支持范围请求的服务器</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">RangeRequestClient</Badge>
                  <span className="text-sm">传统范围请求和文件解压</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-green-50 text-green-700">SmartZipExtractor</Badge>
                  <span className="text-sm">智能ZIP解析和按需提取</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">OPFSManager</Badge>
                  <span className="text-sm">管理本地文件系统</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">CrossOriginFramework</Badge>
                  <span className="text-sm">跨域通信协调器</span>
                </div>
              </div>
            </div>
            
            <div className="space-y-3">
              <h4>技术栈</h4>
              <div className="grid grid-cols-2 gap-2">
                <Badge>JSZip</Badge>
                <Badge>Range Requests</Badge>
                <Badge>OPFS</Badge>
                <Badge>PostMessage API</Badge>
                <Badge>File System API</Badge>
                <Badge>ArrayBuffer</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 工作流程 */}
      <Card>
        <CardHeader>
          <CardTitle>工作流程详解</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              {
                step: 1,
                title: "服务器准备",
                description: "生成包含配置文件的 ZIP 压缩包，支持 HTTP Range 请求头",
                technical: "使用 JSZip 生成压缩包，模拟服务器的 Range 请求处理逻辑"
              },
              {
                step: 2,
                title: "智能解析",
                description: "读取ZIP末尾的EOCD记录，解析中央目录获取文件索引",
                technical: "通过少量范围请求获取完整的ZIP文件结构信息"
              },
              {
                step: 3,
                title: "按需提取",
                description: "根据中央目录信息，精确定位并提取特定文件",
                technical: "计算文件偏移量，使用范围请求直接获取压缩数据"
              },
              {
                step: 4,
                title: "原地解压",
                description: "使用浏览器原生DecompressionStream解压缩文件",
                technical: "支持Deflate等压缩算法的流式解压缩"
              },
              {
                step: 5,
                title: "OPFS存储",
                description: "将提取的文件保存到Origin Private File System",
                technical: "使用navigator.storage.getDirectory() API进行私有存储"
              },
              {
                step: 6,
                title: "跨域共享",
                description: "通过PostMessage API与框架页面通信，共享文件句柄",
                technical: "使用MessageChannel或SharedArrayBuffer传递文件引用"
              }
            ].map((item, index) => (
              <div key={index} className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-800 rounded-full flex items-center justify-center text-sm font-medium">
                  {item.step}
                </div>
                <div className="flex-1 space-y-1">
                  <h5 className="font-medium">{item.title}</h5>
                  <p className="text-sm text-gray-600">{item.description}</p>
                  <p className="text-xs text-gray-500 italic">{item.technical}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* CORS 解决方案 */}
      <Card>
        <CardHeader>
          <CardTitle>CORS 限制解决方案</CardTitle>
          <CardDescription>
            如何在跨域环境下实现文件共享
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertDescription>
              <strong>问题:</strong> 浏览器的同源策略阻止不同 Origin 之间直接访问彼此的资源和文件系统。
            </AlertDescription>
          </Alert>
          
          <div className="space-y-3">
            <h4>解决策略</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 border rounded">
                <h5 className="font-medium mb-2">1. Origin 隔离</h5>
                <p className="text-sm text-gray-600">
                  每个 Origin 维护自己的网络请求和 OPFS 存储空间，确保数据安全性
                </p>
              </div>
              <div className="p-3 border rounded">
                <h5 className="font-medium mb-2">2. 消息通信</h5>
                <p className="text-sm text-gray-600">
                  使用 PostMessage API 在不同 Origin 之间传递指令和状态信息
                </p>
              </div>
              <div className="p-3 border rounded">
                <h5 className="font-medium mb-2">3. 文件句柄传递</h5>
                <p className="text-sm text-gray-600">
                  通过 MessageChannel 传递 FileSystemFileHandle，实现跨域文件访问
                </p>
              </div>
              <div className="p-3 border rounded">
                <h5 className="font-medium mb-2">4. 框架协调</h5>
                <p className="text-sm text-gray-600">
                  可信任的框架页面作为调度中心，协调各个 Origin 的文件操作
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 性能优化 */}
      <Card>
        <CardHeader>
          <CardTitle>性能优化要点</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4>智能范围请求优化</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• 只读取ZIP末尾1KB数据解析EOCD记录</li>
                <li>• 一次范围请求获取完整中央目录</li>
                <li>• 精确计算每个文件的数据偏移量</li>
                <li>• 批量请求多个小文件的数据段</li>
                <li>• 使用原生DecompressionStream提升性能</li>
                <li>• 支持并发提取和流式处理</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h4>本地存储优化</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• OPFS 流式写入避免内存峰值</li>
                <li>• 压缩文件的增量更新支持</li>
                <li>• 本地缓存策略和过期管理</li>
                <li>• 文件完整性校验机制</li>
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
                <p className="text-xs text-gray-600 mt-1">OPFS + DecompressionStream</p>
              </div>
              <div className="text-center p-3 border rounded">
                <h5 className="font-medium mb-2">Firefox</h5>
                <Badge variant="secondary">良好支持</Badge>
                <p className="text-xs text-gray-600 mt-1">DecompressionStream 65+</p>
              </div>
              <div className="text-center p-3 border rounded">
                <h5 className="font-medium mb-2">Safari</h5>
                <Badge variant="outline">有限支持</Badge>
                <p className="text-xs text-gray-600 mt-1">需要 Polyfill</p>
              </div>
            </div>
            
            <Alert>
              <AlertDescription>
                <strong>注意:</strong> OPFS 需要 HTTPS 环境和现代浏览器支持。在不支持的环境中可以回退到 IndexedDB 或 localStorage。
              </AlertDescription>
            </Alert>
          </div>
        </CardContent>
      </Card>

      {/* 智能ZIP范围请求详解 */}
      <Card>
        <CardHeader>
          <CardTitle>智能ZIP范围请求详解</CardTitle>
          <CardDescription>
            深入理解ZIP文件格式和按需提取原理
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4>ZIP文件结构</h4>
              <div className="bg-gray-50 p-3 rounded font-mono text-xs">
                <div>[本地文件头1 + 文件数据1]</div>
                <div>[本地文件头2 + 文件数据2]</div>
                <div>...</div>
                <div className="text-blue-600">[中央目录条目1]</div>
                <div className="text-blue-600">[中央目录条目2]</div>
                <div className="text-red-600">[中央目录结束记录 EOCD]</div>
              </div>
              <p className="text-xs text-gray-600">
                关键：EOCD记录在文件末尾，包含中央目录的位置信息
              </p>
            </div>
            <div className="space-y-3">
              <h4>智能提取步骤</h4>
              <ol className="text-sm space-y-1 text-gray-600">
                <li>1. 读取文件末尾22-1024字节查找EOCD</li>
                <li>2. 从EOCD获取中央目录偏移和大小</li>
                <li>3. 范围请求读取完整中央目录</li>
                <li>4. 解析每个文件的偏移和压缩信息</li>
                <li>5. 按需范围请求特定文件数据</li>
                <li>6. 使用DecompressionStream解压</li>
              </ol>
            </div>
          </div>
          
          <Alert>
            <AlertDescription>
              <strong>性能优势:</strong> 对于100MB的ZIP文件，如果只需要其中的1个配置文件，
              传统方法需要下载100MB，而智能范围请求可能只需要下载2-3KB（中央目录+文件数据）。
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* 实际应用建议 */}
      <Card>
        <CardHeader>
          <CardTitle>实际应用建议</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4>适用场景</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• 微前端应用的资源共享</li>
                <li>• 大型单页应用的按需加载</li>
                <li>• 离线优先的 PWA 应用</li>
                <li>• 多租户 SaaS 配置管理</li>
                <li>• 大型文档/资源库的选择性下载</li>
                <li>• 游戏资源的流式加载</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h4>最佳实践</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• 确保服务器正确支持Range请求</li>
                <li>• 实现文件完整性校验（CRC32）</li>
                <li>• 处理网络中断和重试逻辑</li>
                <li>• 实现文件版本控制机制</li>
                <li>• 考虑安全性和权限控制</li>
                <li>• 使用HTTPS保证传输安全</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};