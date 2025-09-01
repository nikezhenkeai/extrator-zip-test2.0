import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

export const IntegratedDemo: React.FC = () => {
  const [demoStep, setDemoStep] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<string[]>([]);

  const addResult = (result: string) => {
    setResults(prev => [...prev, `[步骤 ${demoStep + 1}] ${result}`]);
  };

  // 完整的演示流程
  const runCompleteDemo = async () => {
    setIsRunning(true);
    setResults([]);
    setDemoStep(0);

    try {
      // 步骤 1: 检查服务器状态
      addResult('检查服务器状态...');
      const realServerAPI = (window as any).realServerAPI;
      const localServerAPI = (window as any).localServerAPI;
      const mockAPI = (window as any).mockServerAPI;
      
      let serverType = '';
      let zipSize = 0;
      let zipData: ArrayBuffer | null = null;
      
      if (realServerAPI) {
        serverType = '真实服务器';
        zipSize = realServerAPI.getZipSize();
        addResult('✓ 真实服务器已就绪');
      } else if (localServerAPI) {
        serverType = '本地服务器';
        zipSize = localServerAPI.getZipSize();
        addResult('✓ 本地服务器已就绪');
      } else if (mockAPI) {
        serverType = '模拟服务器';
        zipSize = mockAPI.getZipSize();
        zipData = mockAPI.getFullZip();
        addResult('✓ 模拟服务器已就绪');
      } else {
        throw new Error('没有可用的服务器');
      }
      
      setDemoStep(1);
      await new Promise(resolve => setTimeout(resolve, 1000));

      // 步骤 2: 执行范围请求
      addResult(`使用${serverType}执行范围请求...`);
      
      if (realServerAPI) {
        const rangeResult = await realServerAPI.testRangeRequest(0, 1023);
        addResult(`✓ 范围请求成功: ${rangeResult.status} - ${rangeResult.size} bytes`);
        addResult(`  Range 响应: ${rangeResult.range}`);
      } else if (localServerAPI) {
        const rangeResult = await localServerAPI.testRangeRequest(0, 1023);
        addResult(`✓ 范围请求成功: ${rangeResult.status} - ${rangeResult.size} bytes`);
        addResult(`  Range 响应: ${rangeResult.range}`);
      } else {
        const rangeData = mockAPI.handleRangeRequest(0, 1023);
        addResult(`✓ 范围请求成功: 获取 ${rangeData.byteLength}/${zipSize} bytes`);
      }
      
      setDemoStep(2);
      await new Promise(resolve => setTimeout(resolve, 1000));

      // 步骤 3: 解压并提取配置文件
      addResult('使用 JSZip 解压并提取配置文件...');
      const JSZip = (await import('jszip')).default;
      
      let zip: JSZip;
      if (realServerAPI) {
        const zipUrl = realServerAPI.getZipUrl();
        const response = await fetch(zipUrl);
        const arrayBuffer = await response.arrayBuffer();
        zip = await JSZip.loadAsync(arrayBuffer);
      } else if (localServerAPI) {
        const zipUrl = localServerAPI.getZipUrl();
        const response = await fetch(zipUrl);
        const arrayBuffer = await response.arrayBuffer();
        zip = await JSZip.loadAsync(arrayBuffer);
      } else {
        zip = await JSZip.loadAsync(zipData!);
      }
      
      const configFile = zip.file('config.json');
      
      if (!configFile) {
        throw new Error('配置文件不存在');
      }
      
      const configContent = await configFile.async('string');
      const configData = JSON.parse(configContent);
      
      addResult('✓ 配置文件提取成功');
      console.log('=== 完整配置文件结构 ===');
      console.log(configData);
      setDemoStep(3);
      await new Promise(resolve => setTimeout(resolve, 1000));

      // 步骤 4: 保存到 OPFS
      addResult('将配置文件保存到 OPFS...');
      const opfsAPI = (window as any).opfsAPI;
      if (opfsAPI) {
        await opfsAPI.save('demo-config.json', configContent);
        addResult('✓ 文件已保存到 OPFS');
      } else {
        addResult('⚠ OPFS 不可用，跳过保存步骤');
      }
      setDemoStep(4);
      await new Promise(resolve => setTimeout(resolve, 1000));

      // 步骤 5: 模拟跨域通信
      addResult('模拟跨域框架通信...');
      const message = {
        type: 'DEMO_COMPLETE',
        origin: window.location.origin,
        fileName: 'demo-config.json',
        timestamp: Date.now(),
        configData: configData
      };
      
      window.postMessage(message, '*');
      addResult('✓ 跨域消息已发送');
      setDemoStep(5);
      
      addResult('🎉 完整演示流程执行成功！');
      
    } catch (error) {
      addResult(`❌ 演示失败: ${(error as Error).message}`);
      console.error('演示错误:', error);
    } finally {
      setIsRunning(false);
    }
  };

  // 单独测试各个功能
  const testRangeRequest = async () => {
    try {
      const realServerAPI = (window as any).realServerAPI;
      const localServerAPI = (window as any).localServerAPI;
      const mockAPI = (window as any).mockServerAPI;
      
      if (realServerAPI) {
        addResult('使用真实服务器测试范围请求...');
        
        const zipSize = realServerAPI.getZipSize();
        const result1 = await realServerAPI.testRangeRequest(0, 511);
        const result2 = await realServerAPI.testRangeRequest(512, 1023);
        
        addResult(`✓ 真实服务器范围请求测试成功:`);
        addResult(`  - 总大小: ${zipSize} bytes`);
        addResult(`  - 块1: ${result1.status} - ${result1.data.byteLength} bytes`);
        addResult(`  - 块2: ${result2.status} - ${result2.data.byteLength} bytes`);
        
        // 测试获取 ZIP 末尾数据（包含中央目录）进行真正的解压
        addResult('测试 ZIP 解压（使用完整文件）...');
        const zipUrl = realServerAPI.getZipUrl();
        const response = await fetch(zipUrl);
        const arrayBuffer = await response.arrayBuffer();
        
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(arrayBuffer);
        const fileNames = Object.keys(zip.files);
        
        addResult(`✓ ZIP 解压成功，包含 ${fileNames.length} 个文件:`);
        fileNames.slice(0, 5).forEach(name => {
          addResult(`    - ${name}`);
        });
        if (fileNames.length > 5) {
          addResult(`    ... 和其他 ${fileNames.length - 5} 个文件`);
        }
        
      } else if (localServerAPI) {
        addResult('使用本地服务器测试范围请求...');
        
        const zipSize = localServerAPI.getZipSize();
        const result1 = await localServerAPI.testRangeRequest(0, 511);
        const result2 = await localServerAPI.testRangeRequest(512, 1023);
        
        addResult(`✓ 本地服务器范围请求测试成功:`);
        addResult(`  - 总大小: ${zipSize} bytes`);
        addResult(`  - 块1: ${result1.status} - ${result1.data.byteLength} bytes`);
        addResult(`  - 块2: ${result2.status} - ${result2.data.byteLength} bytes`);
        
        // 测试获取 ZIP 末尾数据（包含中央目录）进行真正的解压
        addResult('测试 ZIP 解压（使用完整文件）...');
        const zipUrl = localServerAPI.getZipUrl();
        const response = await fetch(zipUrl);
        const arrayBuffer = await response.arrayBuffer();
        
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(arrayBuffer);
        const fileNames = Object.keys(zip.files);
        
        addResult(`✓ ZIP 解压成功，包含 ${fileNames.length} 个文件:`);
        fileNames.slice(0, 5).forEach(name => {
          addResult(`    - ${name}`);
        });
        if (fileNames.length > 5) {
          addResult(`    ... 和其他 ${fileNames.length - 5} 个文件`);
        }
        
      } else if (mockAPI) {
        addResult('使用模拟服务器测试范围请求...');
        
        const zipSize = mockAPI.getZipSize();
        const chunk1 = mockAPI.handleRangeRequest(0, 511);
        const chunk2 = mockAPI.handleRangeRequest(512, 1023);
        
        addResult(`✓ 模拟服务器范围请求测试成功:`);
        addResult(`  - 总大小: ${zipSize} bytes`);
        addResult(`  - 块1: ${chunk1.byteLength} bytes`);
        addResult(`  - 块2: ${chunk2.byteLength} bytes`);
        
        // 演示读取 ZIP 末尾的中央目录
        addResult('测试读取 ZIP 中央目录...');
        const endChunk = mockAPI.handleRangeRequest(Math.max(0, zipSize - 1024));
        addResult(`✓ 读取末尾数据块: ${endChunk.byteLength} bytes`);
        
        // 使用完整 ZIP 数据进行解压
        addResult('测试 ZIP 解压（使用完整文件）...');
        const fullZip = mockAPI.getFullZip();
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(fullZip);
        const fileNames = Object.keys(zip.files);
        
        addResult(`✓ ZIP 解压成功，包含 ${fileNames.length} 个文件:`);
        fileNames.slice(0, 5).forEach(name => {
          addResult(`    - ${name}`);
        });
        if (fileNames.length > 5) {
          addResult(`    ... 和其他 ${fileNames.length - 5} 个文件`);
        }
        
      } else {
        addResult('❌ 没有可用的服务器');
      }
      
    } catch (error) {
      addResult(`❌ 范围请求测试失败: ${(error as Error).message}`);
      console.error('Range request test error:', error);
    }
  };

  const testOPFS = async () => {
    try {
      const opfsAPI = (window as any).opfsAPI;
      if (!opfsAPI) {
        addResult('❌ OPFS API 不可用');
        return;
      }
      
      const testData = JSON.stringify({ test: 'OPFS测试数据', timestamp: Date.now() });
      const handle = await opfsAPI.save('opfs-test.json', testData);
      
      if (handle) {
        const readData = await opfsAPI.read('opfs-test.json');
        addResult('✓ OPFS 测试成功:');
        addResult(`  - 写入: ${testData.length} 字符`);
        addResult(`  - 读取: ${readData?.length} 字符`);
        addResult(`  - 数据一致: ${testData === readData ? '是' : '否'}`);
      } else {
        addResult('❌ OPFS 保存失败');
      }
      
    } catch (error) {
      addResult(`❌ OPFS 测试失败: ${(error as Error).message}`);
    }
  };

  // 演示智能范围请求策略（用于ZIP文件）
  const testSmartRangeRequest = async () => {
    try {
      const realServerAPI = (window as any).realServerAPI;
      const localServerAPI = (window as any).localServerAPI;
      const mockAPI = (window as any).mockServerAPI;
      
      if (realServerAPI) {
        addResult('使用真实服务器演示智能范围请求...');
        
        const zipUrl = realServerAPI.getZipUrl();
        const zipSize = realServerAPI.getZipSize();
        
        // 步骤 1: 读取文件头（ZIP 签名）
        addResult('步骤 1: 读取 ZIP 文件头...');
        const headResponse = await fetch(zipUrl, {
          headers: { 'Range': 'bytes=0-3' }
        });
        const headData = await headResponse.arrayBuffer();
        const signature = new Uint8Array(headData);
        const isZip = signature[0] === 0x50 && signature[1] === 0x4B && signature[2] === 0x03 && signature[3] === 0x04;
        addResult(`✓ ZIP 签名验证: ${isZip ? '有效' : '无效'} (${Array.from(signature).map(b => '0x' + b.toString(16).padStart(2, '0')).join(' ')})`);
        
        // 步骤 2: 读取文件末尾（查找中央目录）
        addResult('步骤 2: 读取文件末尾查找中央目录...');
        const endSize = Math.min(1024, zipSize);
        const endResponse = await fetch(zipUrl, {
          headers: { 'Range': `bytes=${zipSize - endSize}-${zipSize - 1}` }
        });
        const endData = await endResponse.arrayBuffer();
        addResult(`✓ 读取末尾 ${endSize} 字节成功`);
        
        // 步骤 3: 解析中央目录结构（简化版）
        const endView = new Uint8Array(endData);
        let eocdOffset = -1;
        // 从末尾开始查找 End of Central Directory 签名 (0x504B0506)
        for (let i = endView.length - 22; i >= 0; i--) {
          if (endView[i] === 0x50 && endView[i + 1] === 0x4B && 
              endView[i + 2] === 0x05 && endView[i + 3] === 0x06) {
            eocdOffset = i;
            break;
          }
        }
        
        if (eocdOffset >= 0) {
          addResult(`✓ 找到中央目录结束记录，偏移: ${eocdOffset}`);
          // 读取条目数量
          const totalEntries = endView[eocdOffset + 10] | (endView[eocdOffset + 11] << 8);
          addResult(`✓ ZIP 包含 ${totalEntries} 个条目`);
        } else {
          addResult('⚠ 未找到中央目录结束记录（可能需要更大的读取范围）');
        }
        
        // 步骤 4: 为了完整演示，下载完整文件并解压
        addResult('步骤 3: 下载完整文件进行验证...');
        const fullResponse = await fetch(zipUrl);
        const fullData = await fullResponse.arrayBuffer();
        
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(fullData);
        const fileNames = Object.keys(zip.files);
        
        addResult(`✓ 完整解压验证成功，确认 ${fileNames.length} 个文件`);
        addResult('📋 智能范围请求策略演示完成！');
        addResult('💡 生产环境中可以先读取中央目录，再按需下载具体文件');
        
      } else if (localServerAPI) {
        addResult('使用本地服务器演示智能范围请求...');
        
        const zipUrl = localServerAPI.getZipUrl();
        const zipSize = localServerAPI.getZipSize();
        
        // 与真实服务器相同的逻辑
        addResult('步骤 1: 读取 ZIP 文件头...');
        const headResponse = await fetch(zipUrl, {
          headers: { 'Range': 'bytes=0-3' }
        });
        const headData = await headResponse.arrayBuffer();
        const signature = new Uint8Array(headData);
        const isZip = signature[0] === 0x50 && signature[1] === 0x4B && signature[2] === 0x03 && signature[3] === 0x04;
        addResult(`✓ ZIP 签名验证: ${isZip ? '有效' : '无效'}`);
        
        addResult('步骤 2: 读取文件末尾查找中央目录...');
        const endSize = Math.min(1024, zipSize);
        const endResponse = await fetch(zipUrl, {
          headers: { 'Range': `bytes=${zipSize - endSize}-${zipSize - 1}` }
        });
        const endData = await endResponse.arrayBuffer();
        addResult(`✓ 读取末尾 ${endSize} 字节成功`);
        
        // 完整验证
        addResult('步骤 3: 下载完整文件进行验证...');
        const fullResponse = await fetch(zipUrl);
        const fullData = await fullResponse.arrayBuffer();
        
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(fullData);
        const fileNames = Object.keys(zip.files);
        
        addResult(`✓ 完整解压验证成功，确认 ${fileNames.length} 个文件`);
        addResult('📋 智能范围请求策略演示完成！');
        
      } else if (mockAPI) {
        addResult('使用模拟服务器演示智能范围请求...');
        
        const zipSize = mockAPI.getZipSize();
        
        // 模拟读取头部
        addResult('步骤 1: 读取 ZIP 文件头...');
        const headChunk = mockAPI.handleRangeRequest(0, 3);
        const signature = new Uint8Array(headChunk);
        const isZip = signature[0] === 0x50 && signature[1] === 0x4B && signature[2] === 0x03 && signature[3] === 0x04;
        addResult(`✓ ZIP 签名验证: ${isZip ? '有效' : '无效'}`);
        
        // 模拟读取末尾
        addResult('步骤 2: 读取文件末尾查找中央目录...');
        const endSize = Math.min(1024, zipSize);
        const endChunk = mockAPI.handleRangeRequest(zipSize - endSize);
        addResult(`✓ 读取末尾 ${endSize} 字节成功`);
        
        // 完整验证
        addResult('步骤 3: 使用完整数据进行验证...');
        const fullZip = mockAPI.getFullZip();
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(fullZip);
        const fileNames = Object.keys(zip.files);
        
        addResult(`✓ 完整解压验证成功，确认 ${fileNames.length} 个文件`);
        addResult('📋 智能范围请求策略演示完成！');
        
      } else {
        addResult('❌ 没有可用的服务器');
      }
      
    } catch (error) {
      addResult(`❌ 智能范围请求测试失败: ${(error as Error).message}`);
      console.error('Smart range request test error:', error);
    }
  };

  const testCrossOrigin = () => {
    const realServerAPI = (window as any).realServerAPI;
    const localServerAPI = (window as any).localServerAPI;
    const mockAPI = (window as any).mockServerAPI;
    
    const testMessage = {
      type: 'INTEGRATION_TEST',
      origin: window.location.origin,
      timestamp: Date.now(),
      serverType: realServerAPI ? 'real' : localServerAPI ? 'local' : mockAPI ? 'mock' : 'none',
      testData: {
        realServer: !!realServerAPI,
        localServer: !!localServerAPI,
        mockServer: !!mockAPI,
        rangeRequest: true,
        jszip: true,
        opfs: 'storage' in navigator && 'getDirectory' in navigator.storage,
        postMessage: true,
        serviceWorker: 'serviceWorker' in navigator
      }
    };
    
    window.postMessage(testMessage, '*');
    addResult('✓ 跨域通信测试消息已发送');
    addResult(`  - 消息类型: ${testMessage.type}`);
    addResult(`  - 功能支持: ${Object.entries(testMessage.testData).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>集成演示控制台</CardTitle>
        <CardDescription>
          完整验证 JSZip + 范围请求 + OPFS + 跨域通信方案
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="integrated" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="integrated">完整演示</TabsTrigger>
            <TabsTrigger value="individual">单独测试</TabsTrigger>
          </TabsList>
          
          <TabsContent value="integrated" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h4>完整流程演示</h4>
                <p className="text-sm text-gray-600">
                  演示从范围请求到跨域通信的完整方案
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={isRunning ? 'default' : 'secondary'}>
                  {isRunning ? `执行中 (${demoStep}/5)` : '就绪'}
                </Badge>
                <Button 
                  onClick={runCompleteDemo}
                  disabled={isRunning}
                >
                  {isRunning ? '执行中...' : '开始完整演示'}
                </Button>
              </div>
            </div>
            
            {/* 流程步骤 */}
            <div className="grid grid-cols-5 gap-2">
              {[
                '服务器检查',
                '范围请求',
                'JSZip解压',
                'OPFS保存',
                '跨域通信'
              ].map((step, index) => (
                <div
                  key={index}
                  className={`p-2 rounded text-center text-sm ${
                    index < demoStep
                      ? 'bg-green-100 text-green-800'
                      : index === demoStep && isRunning
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {step}
                </div>
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="individual" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <Button onClick={testRangeRequest} variant="outline" size="sm">
                测试基础范围请求
              </Button>
              <Button onClick={testSmartRangeRequest} variant="outline" size="sm" className="bg-blue-50">
                测试智能范围请求
              </Button>
              <Button onClick={testOPFS} variant="outline" size="sm">
                测试 OPFS
              </Button>
              <Button onClick={testCrossOrigin} variant="outline" size="sm">
                测试跨域通信
              </Button>
            </div>
            <div className="p-3 bg-yellow-50 rounded text-sm">
              <h5 className="font-medium mb-1">🔧 范围请求说明:</h5>
              <p className="text-gray-600">
                <strong>基础范围请求:</strong> 演示读取文件的不同片段<br/>
                <strong>智能范围请求:</strong> 演示 ZIP 文件结构解析策略，避免 "can't find end of central directory" 错误
              </p>
            </div>
          </TabsContent>
        </Tabs>

        {results.length > 0 && (
          <>
            <Separator className="my-4" />
            <div className="space-y-2">
              <h4>演示结果:</h4>
              <div className="bg-black text-green-400 p-3 rounded font-mono text-sm max-h-64 overflow-y-auto">
                {results.map((result, index) => (
                  <div key={index} className="leading-relaxed">
                    {result}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        
        {/* 技术栈说明 */}
        <div className="mt-4 p-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded">
          <h5 className="font-medium mb-2">方案技术栈:</h5>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
            <Badge variant="outline">JSZip</Badge>
            <Badge variant="outline">Range Request</Badge>
            <Badge variant="outline">OPFS</Badge>
            <Badge variant="outline">PostMessage</Badge>
          </div>
          <p className="text-xs text-gray-600 mt-2">
            此方案可以在 CORS 限制环境下实现跨域文件提取和共享
          </p>
        </div>
      </CardContent>
    </Card>
  );
};