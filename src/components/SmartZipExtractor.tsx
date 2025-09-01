import React, { useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Progress } from './ui/progress';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';

interface ZipFileEntry {
  filename: string;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  compressionMethod: number;
  crc32: number;
  isDirectory: boolean;
}

interface ZipCentralDirectory {
  entries: ZipFileEntry[];
  totalEntries: number;
  centralDirOffset: number;
  centralDirSize: number;
}

export const SmartZipExtractor: React.FC = () => {
  const [progress, setProgress] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [centralDirectory, setCentralDirectory] = useState<ZipCentralDirectory | null>(null);
  const [extractedFiles, setExtractedFiles] = useState<Map<string, string>>(new Map());
  const [log, setLog] = useState<string[]>([]);
  
  // 检查浏览器兼容性
  const browserSupport = {
    decompressionStream: typeof DecompressionStream !== 'undefined',
    rangeRequest: true, // 所有现代浏览器都支持
    opfs: 'storage' in navigator && 'getDirectory' in navigator.storage
  };

  const addLog = (message: string) => {
    setLog(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
    console.log(message);
  };

  // 读取ZIP文件的End of Central Directory Record
  const findEndOfCentralDirectory = async (zipUrl: string, zipSize: number): Promise<ArrayBuffer> => {
    // ZIP的EOCD最小长度为22字节，但可能有注释，所以读取更多数据
    const readSize = Math.min(1024, zipSize);
    const response = await fetch(zipUrl, {
      headers: { 'Range': `bytes=${zipSize - readSize}-${zipSize - 1}` }
    });
    
    if (response.status !== 206) {
      throw new Error('服务器不支持范围请求');
    }
    
    return response.arrayBuffer();
  };

  // 解析End of Central Directory Record
  const parseEndOfCentralDirectory = (data: ArrayBuffer, zipSize: number) => {
    const view = new DataView(data);
    const searchData = new Uint8Array(data);
    
    // 从后往前查找EOCD签名 0x06054b50
    for (let i = searchData.length - 22; i >= 0; i--) {
      if (searchData[i] === 0x50 && searchData[i + 1] === 0x4B && 
          searchData[i + 2] === 0x05 && searchData[i + 3] === 0x06) {
        
        const eocdOffset = i;
        addLog(`✓ 找到EOCD记录，偏移: ${eocdOffset}`);
        
        // 解析EOCD记录
        const totalEntries = view.getUint16(eocdOffset + 10, true); // 中央目录总条目数
        const centralDirSize = view.getUint32(eocdOffset + 12, true); // 中央目录大小
        const centralDirOffset = view.getUint32(eocdOffset + 16, true); // 中央目录偏移
        
        addLog(`  总条目数: ${totalEntries}`);
        addLog(`  中央目录大小: ${centralDirSize} bytes`);
        addLog(`  中央目录偏移: ${centralDirOffset}`);
        
        return { totalEntries, centralDirSize, centralDirOffset };
      }
    }
    
    throw new Error('未找到EOCD记录');
  };

  // 读取并解析中央目录
  const readCentralDirectory = async (zipUrl: string, offset: number, size: number): Promise<ZipFileEntry[]> => {
    addLog(`读取中央目录: 偏移=${offset}, 大小=${size}`);
    
    const response = await fetch(zipUrl, {
      headers: { 'Range': `bytes=${offset}-${offset + size - 1}` }
    });
    
    if (response.status !== 206) {
      throw new Error('无法读取中央目录');
    }
    
    const data = await response.arrayBuffer();
    const view = new DataView(data);
    const entries: ZipFileEntry[] = [];
    
    let pos = 0;
    while (pos < data.byteLength - 46) { // 46是中央目录文件头的最小长度
      // 检查中央目录文件头签名 0x02014b50
      const signature = view.getUint32(pos, true);
      if (signature !== 0x02014b50) {
        break;
      }
      
      // 解析文件头信息
      const compressionMethod = view.getUint16(pos + 10, true);
      const crc32 = view.getUint32(pos + 16, true);
      const compressedSize = view.getUint32(pos + 20, true);
      const uncompressedSize = view.getUint32(pos + 24, true);
      const filenameLength = view.getUint16(pos + 28, true);
      const extraFieldLength = view.getUint16(pos + 30, true);
      const commentLength = view.getUint16(pos + 32, true);
      const localHeaderOffset = view.getUint32(pos + 42, true);
      
      // 读取文件名
      const filenameBytes = new Uint8Array(data, pos + 46, filenameLength);
      const filename = new TextDecoder('utf-8').decode(filenameBytes);
      
      const isDirectory = filename.endsWith('/');
      
      entries.push({
        filename,
        compressedSize,
        uncompressedSize,
        localHeaderOffset,
        compressionMethod,
        crc32,
        isDirectory
      });
      
      // 移动到下一个条目
      pos += 46 + filenameLength + extraFieldLength + commentLength;
    }
    
    addLog(`✓ 解析完成，共找到 ${entries.length} 个条目`);
    return entries;
  };

  // 提取特定文件
  const extractSpecificFile = async (zipUrl: string, entry: ZipFileEntry): Promise<string> => {
    if (entry.isDirectory) {
      throw new Error('不能提取目录');
    }
    
    addLog(`提取文件: ${entry.filename}`);
    
    // 首先读取本地文件头以获取准确的数据偏移
    const localHeaderResponse = await fetch(zipUrl, {
      headers: { 'Range': `bytes=${entry.localHeaderOffset}-${entry.localHeaderOffset + 29}` }
    });
    
    const localHeaderData = await localHeaderResponse.arrayBuffer();
    const localHeaderView = new DataView(localHeaderData);
    
    // 检查本地文件头签名 0x04034b50
    const signature = localHeaderView.getUint32(0, true);
    if (signature !== 0x04034b50) {
      throw new Error('本地文件头签名无效');
    }
    
    const localFilenameLength = localHeaderView.getUint16(26, true);
    const localExtraFieldLength = localHeaderView.getUint16(28, true);
    
    // 计算文件数据的实际偏移
    const fileDataOffset = entry.localHeaderOffset + 30 + localFilenameLength + localExtraFieldLength;
    
    addLog(`  文件数据偏移: ${fileDataOffset}`);
    addLog(`  压缩大小: ${entry.compressedSize} bytes`);
    
    // 读取压缩的文件数据
    const fileDataResponse = await fetch(zipUrl, {
      headers: { 'Range': `bytes=${fileDataOffset}-${fileDataOffset + entry.compressedSize - 1}` }
    });
    
    const compressedData = await fileDataResponse.arrayBuffer();
    
    if (entry.compressionMethod === 0) {
      // 无压缩，直接返回
      addLog(`  ✓ 无压缩文件，直接读取`);
      return new TextDecoder('utf-8').decode(compressedData);
    } else if (entry.compressionMethod === 8) {
      // Deflate压缩，需要解压
      addLog(`  ✓ Deflate压缩，开始解压...`);
      
      try {
        // 检查浏览器是否支持DecompressionStream
        if (typeof DecompressionStream !== 'undefined') {
          // 使用浏览器内置的DecompressionStream
          addLog(`  使用浏览器内置DecompressionStream解压...`);
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          const reader = ds.readable.getReader();
          
          writer.write(new Uint8Array(compressedData));
          writer.close();
          
          const chunks: Uint8Array[] = [];
          let result;
          while (!(result = await reader.read()).done) {
            chunks.push(result.value);
          }
          
          // 合并所有块
          const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
          const decompressed = new Uint8Array(totalLength);
          let offset = 0;
          for (const chunk of chunks) {
            decompressed.set(chunk, offset);
            offset += chunk.length;
          }
          
          addLog(`  ✓ 解压完成: ${decompressed.length} bytes`);
          return new TextDecoder('utf-8').decode(decompressed);
        } else {
          // Fallback: 使用JSZip进行解压（需要构造一个最小的ZIP结构）
          addLog(`  浏览器不支持DecompressionStream，使用JSZip fallback...`);
          
          // 构造一个最小的ZIP文件结构来让JSZip解压这个文件
          const JSZip = (await import('jszip')).default;
          
          // 创建一个临时ZIP，只包含这一个文件
          const tempZip = new JSZip();
          
          // 由于我们只有压缩数据，我们需要告诉用户这是一个限制
          addLog(`  ⚠ 当前浏览器不支持原生解压，建议使用Chrome 80+或Firefox 65+`);
          addLog(`  📥 将直接返回压缩数据的十六进制表示...`);
          
          // 将压缩数据转换为十六进制字符串作为fallback
          const hexData = Array.from(new Uint8Array(compressedData))
            .map(b => b.toString(16).padStart(2, '0'))
            .join(' ');
          
          return `[压缩数据 - 需要支持DecompressionStream的浏览器]\n长度: ${compressedData.byteLength} bytes\n十六进制: ${hexData.substring(0, 200)}${hexData.length > 200 ? '...' : ''}`;
        }
        
      } catch (error) {
        addLog(`  ❌ 解压失败: ${error}`);
        throw new Error(`解压失败: ${error}`);
      }
    } else {
      throw new Error(`不支持的压缩方法: ${entry.compressionMethod}`);
    }
  };

  // 分析ZIP结构
  const analyzeZipStructure = async () => {
    setIsProcessing(true);
    setProgress(0);
    setLog([]);
    setCentralDirectory(null);
    
    try {
      // 获取服务器API
      const realServerAPI = (window as any).realServerAPI;
      const localServerAPI = (window as any).localServerAPI;
      const mockAPI = (window as any).mockServerAPI;
      
      let zipUrl: string;
      let zipSize: number;
      
      if (realServerAPI) {
        zipUrl = realServerAPI.getZipUrl();
        zipSize = realServerAPI.getZipSize();
        addLog('🌐 使用真实服务器');
      } else if (localServerAPI) {
        zipUrl = localServerAPI.getZipUrl();
        zipSize = localServerAPI.getZipSize();
        addLog('🔧 使用本地服务器');
      } else if (mockAPI) {
        // 模拟服务器需要特殊处理
        addLog('❌ 模拟服务器不支持真实的范围请求，请使用本地服务器或真实服务器');
        return;
      } else {
        throw new Error('没有可用的服务器');
      }
      
      addLog(`ZIP文件地址: ${zipUrl}`);
      addLog(`ZIP文件大小: ${zipSize} bytes`);
      setProgress(10);
      
      // 步骤1: 查找End of Central Directory
      addLog('步骤 1: 查找End of Central Directory...');
      const eocdData = await findEndOfCentralDirectory(zipUrl, zipSize);
      const eocdInfo = parseEndOfCentralDirectory(eocdData, zipSize);
      setProgress(30);
      
      // 步骤2: 读取中央目录
      addLog('步骤 2: 读取中央目录...');
      const entries = await readCentralDirectory(zipUrl, eocdInfo.centralDirOffset, eocdInfo.centralDirSize);
      setProgress(60);
      
      // 设置中央目录信息
      const centralDir: ZipCentralDirectory = {
        entries,
        totalEntries: eocdInfo.totalEntries,
        centralDirOffset: eocdInfo.centralDirOffset,
        centralDirSize: eocdInfo.centralDirSize
      };
      
      setCentralDirectory(centralDir);
      setProgress(100);
      
      addLog('🎉 ZIP结构分析完成！');
      addLog(`总共发现 ${entries.length} 个条目，其中 ${entries.filter(e => !e.isDirectory).length} 个文件`);
      
      // 显示文件列表
      const files = entries.filter(e => !e.isDirectory);
      addLog('📋 文件列表:');
      files.slice(0, 10).forEach(file => {
        addLog(`  - ${file.filename} (${file.uncompressedSize} bytes)`);
      });
      if (files.length > 10) {
        addLog(`  ... 和其他 ${files.length - 10} 个文件`);
      }
      
    } catch (error) {
      addLog(`❌ 分析失败: ${(error as Error).message}`);
      console.error('ZIP分析错误:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  // 提取特定文件
  const handleExtractFile = async (entry: ZipFileEntry) => {
    if (entry.isDirectory) {
      addLog(`❌ ${entry.filename} 是目录，无法提取`);
      return;
    }
    
    try {
      setIsProcessing(true);
      addLog(`开始提取: ${entry.filename}`);
      
      const realServerAPI = (window as any).realServerAPI;
      const localServerAPI = (window as any).localServerAPI;
      
      let zipUrl: string;
      if (realServerAPI) {
        zipUrl = realServerAPI.getZipUrl();
      } else if (localServerAPI) {
        zipUrl = localServerAPI.getZipUrl();
      } else {
        throw new Error('没有可用的服务器');
      }
      
      const content = await extractSpecificFile(zipUrl, entry);
      
      // 保存提取的文件内容
      setExtractedFiles(prev => new Map(prev).set(entry.filename, content));
      
      // 自动保存到OPFS
      const opfsAPI = (window as any).opfsAPI;
      if (opfsAPI) {
        await opfsAPI.save(`smart-extract/${entry.filename}`, content);
        addLog(`✓ 已保存到OPFS: smart-extract/${entry.filename}`);
      }
      
      addLog(`✅ 提取成功: ${entry.filename} (${content.length} 字符)`);
      
      // 如果是JSON文件，解析并显示结构
      if (entry.filename.endsWith('.json')) {
        try {
          const parsed = JSON.parse(content);
          console.log(`=== ${entry.filename} 结构 ===`, parsed);
          addLog(`📄 JSON文件已解析，请查看控制台`);
        } catch (e) {
          addLog(`⚠ JSON解析失败: ${e}`);
        }
      }
      
    } catch (error) {
      addLog(`❌ 提取失败: ${(error as Error).message}`);
      console.error('文件提取错误:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>智能ZIP范围请求提取器</CardTitle>
        <CardDescription>
          先解析ZIP中央目录，然后按需提取特定文件，无需下载完整ZIP
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 分析按钮 */}
        <div className="flex gap-2">
          <Button 
            onClick={analyzeZipStructure}
            disabled={isProcessing}
            className="flex-1"
          >
            {isProcessing ? '分析中...' : '🔍 分析ZIP结构'}
          </Button>
          {centralDirectory && (
            <Button 
              variant="outline"
              onClick={() => {
                setCentralDirectory(null);
                setExtractedFiles(new Map());
                setLog([]);
              }}
            >
              重置
            </Button>
          )}
        </div>
        
        {/* 进度条 */}
        {isProcessing && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-gray-600">进度: {progress}%</p>
          </div>
        )}
        
        {/* 中央目录信息 */}
        {centralDirectory && (
          <div className="space-y-4">
            <Separator />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3 bg-blue-50 rounded">
                <div className="text-sm text-blue-600">总条目数</div>
                <div className="text-xl font-bold text-blue-900">{centralDirectory.totalEntries}</div>
              </div>
              <div className="p-3 bg-green-50 rounded">
                <div className="text-sm text-green-600">文件数量</div>
                <div className="text-xl font-bold text-green-900">
                  {centralDirectory.entries.filter(e => !e.isDirectory).length}
                </div>
              </div>
              <div className="p-3 bg-purple-50 rounded">
                <div className="text-sm text-purple-600">目录数量</div>
                <div className="text-xl font-bold text-purple-900">
                  {centralDirectory.entries.filter(e => e.isDirectory).length}
                </div>
              </div>
            </div>
            
            {/* 文件列表 */}
            <div>
              <h4 className="mb-2">📁 文件列表 (点击提取)</h4>
              <div className="max-h-64 overflow-y-auto space-y-1">
                {centralDirectory.entries
                  .filter(entry => !entry.isDirectory)
                  .map((entry, index) => (
                    <div 
                      key={index}
                      className="flex items-center justify-between p-2 border rounded hover:bg-gray-50 cursor-pointer"
                      onClick={() => handleExtractFile(entry)}
                    >
                      <div className="flex-1">
                        <div className="font-mono text-sm">{entry.filename}</div>
                        <div className="text-xs text-gray-500">
                          {entry.uncompressedSize} bytes
                          {entry.compressionMethod === 0 && <Badge variant="outline" className="ml-1">无压缩</Badge>}
                          {entry.compressionMethod === 8 && <Badge variant="outline" className="ml-1">Deflate</Badge>}
                          {extractedFiles.has(entry.filename) && <Badge className="ml-1">已提取</Badge>}
                        </div>
                      </div>
                      <Button size="sm" variant="ghost">
                        {extractedFiles.has(entry.filename) ? '查看' : '提取'}
                      </Button>
                    </div>
                  ))}
              </div>
            </div>
            
            {/* 已提取的文件内容 */}
            {extractedFiles.size > 0 && (
              <div>
                <h4 className="mb-2">📄 已提取的文件内容</h4>
                <div className="space-y-2">
                  {Array.from(extractedFiles.entries()).map(([filename, content]) => (
                    <details key={filename} className="border rounded p-2">
                      <summary className="cursor-pointer font-mono text-sm">
                        {filename} ({content.length} 字符)
                      </summary>
                      <pre className="mt-2 p-2 bg-gray-50 rounded text-xs overflow-auto max-h-32">
                        {content.length > 1000 ? content.substring(0, 1000) + '...' : content}
                      </pre>
                    </details>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        
        {/* 操作日志 */}
        {log.length > 0 && (
          <div className="space-y-2">
            <h4>📋 操作日志</h4>
            <div className="bg-black text-green-400 p-3 rounded text-xs font-mono max-h-48 overflow-y-auto">
              {log.map((entry, index) => (
                <div key={index} className="leading-relaxed">{entry}</div>
              ))}
            </div>
          </div>
        )}
        
        {/* 浏览器兼容性状态 */}
        <div className="p-3 border rounded bg-gray-50">
          <h5 className="font-medium mb-2">🔧 浏览器兼容性</h5>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
            <div className="flex items-center gap-2">
              {browserSupport.rangeRequest ? (
                <Badge className="bg-green-100 text-green-800">✓</Badge>
              ) : (
                <Badge variant="destructive">✗</Badge>
              )}
              <span>范围请求</span>
            </div>
            <div className="flex items-center gap-2">
              {browserSupport.decompressionStream ? (
                <Badge className="bg-green-100 text-green-800">✓</Badge>
              ) : (
                <Badge className="bg-yellow-100 text-yellow-800">⚠</Badge>
              )}
              <span>原生解压</span>
            </div>
            <div className="flex items-center gap-2">
              {browserSupport.opfs ? (
                <Badge className="bg-green-100 text-green-800">✓</Badge>
              ) : (
                <Badge className="bg-yellow-100 text-yellow-800">⚠</Badge>
              )}
              <span>OPFS存储</span>
            </div>
          </div>
          {!browserSupport.decompressionStream && (
            <p className="text-xs text-yellow-700 mt-2">
              ⚠ 当前浏览器不支持原生解压缩，建议使用 Chrome 80+ 或 Firefox 65+ 以获得最佳体验
            </p>
          )}
        </div>

        {/* 技术说明 */}
        <div className="p-3 bg-gradient-to-r from-indigo-50 to-blue-50 rounded">
          <h5 className="font-medium mb-2">🚀 智能范围请求原理</h5>
          <ul className="text-sm text-gray-700 space-y-1">
            <li>1. 读取ZIP文件末尾的EOCD记录获取中央目录位置</li>
            <li>2. 通过范围请求读取完整的中央目录</li>
            <li>3. 解析中央目录获取每个文件的精确位置和压缩信息</li>
            <li>4. 按需使用范围请求直接提取特定文件的压缩数据</li>
            <li>5. 根据压缩方法解压缩文件内容</li>
          </ul>
          <p className="text-xs text-gray-600 mt-2">
            ⚡ 这种方式可以实现真正的按需加载，只下载需要的文件部分！
          </p>
        </div>
      </CardContent>
    </Card>
  );
};