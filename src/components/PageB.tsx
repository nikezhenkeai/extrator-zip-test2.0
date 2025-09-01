import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Badge } from "./ui/badge";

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

interface MessageFromA {
  type: "init" | "getCentralDirectory" | "extractFiles" | "readFileRange";
  data?: any;
}

export const PageB: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [status, setStatus] = useState<string>("待机");

  // ZIP服务器配置
  const zipUrl = 'http://localhost:3001/files/test.zip';

  // 发送消息到A页面
  const sendMessageToA = (type: string, data?: any) => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type, data }, "*");
    }
  };

  useEffect(() => {
    // 监听来自A页面的消息
    const handleMessage = async (event: MessageEvent) => {
      const message: MessageFromA = event.data;

      switch (message.type) {
        case "init":
          setIsConnected(true);
          break;

        case "getCentralDirectory":
          await handleGetCentralDirectory();
          break;

        case "extractFiles":
          if (message.data?.entries) {
            await handleExtractFiles(message.data.entries);
          }
          break;

        case "readFileRange":
          if (message.data) {
            await handleReadFileRange(message.data);
          }
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // 获取ZIP中央目录
  const handleGetCentralDirectory = async () => {
    setStatus("获取中央目录...");
    try {
      const response = await fetch('http://localhost:3001/api/zip/entries');
      if (response.ok) {
        const data = await response.json();
        const centralDir: ZipCentralDirectory = {
          entries: data.entries,
          totalEntries: data.totalEntries,
          centralDirOffset: 0,
          centralDirSize: 0
        };
        sendMessageToA("centralDirectoryReceived", centralDir);
        setStatus("中央目录已发送");
      } else {
        throw new Error(`获取失败: ${response.status}`);
      }
    } catch (error) {
      sendMessageToA("error", `获取中央目录失败: ${error}`);
      setStatus("获取失败");
    }
  };

  // 提取文件到OPFS
  const handleExtractFiles = async (entries: ZipFileEntry[]) => {
    setStatus("提取文件到OPFS...");
    
    try {
      // 获取OPFS根目录
      const opfsRoot = await navigator.storage.getDirectory();
      
      // 获取原始ZIP文件大小
      const zipInfoResponse = await fetch('http://localhost:3001/api/zip/info');
      const zipInfo = await zipInfoResponse.json();
      const originalZipSize = zipInfo.size;

      // 创建OPFS中的ZIP文件
      const opfsZipFile = await opfsRoot.getFileHandle('extracted.zip', { create: true });
      const writable = await opfsZipFile.createWritable();
      
      // 填充原始大小的空数据
      const emptyBuffer = new ArrayBuffer(originalZipSize);
      await writable.write(emptyBuffer);
      await writable.close();

      // 按顺序提取每个文件
      for (const entry of entries) {
        if (!entry.isDirectory) {
          try {
            setStatus(`提取: ${entry.filename}`);
            
            // 从服务器获取文件数据
            const response = await fetch(`http://localhost:3001/api/zip/extract/${encodeURIComponent(entry.filename)}`);
            if (response.ok) {
              const fileData = await response.arrayBuffer();
              
              // 写入到OPFS ZIP文件的对应位置
              const writable = await opfsZipFile.createWritable({ keepExistingData: true });
              await writable.write({
                type: "write",
                position: entry.localHeaderOffset,
                data: fileData
              });
              await writable.close();

              // 通知A页面文件已写入
              sendMessageToA("fileWritten", {
                filename: entry.filename,
                size: fileData.byteLength,
                path: entry.filename
              });
            }
          } catch (error) {
            sendMessageToA("error", `提取文件失败 ${entry.filename}: ${error}`);
          }
        }
      }
      
      setStatus("所有文件提取完成");
    } catch (error) {
      sendMessageToA("error", `OPFS操作失败: ${error}`);
      setStatus("提取失败");
    }
  };

  // 读取文件范围数据
  const handleReadFileRange = async (request: {filename: string, start?: number, end?: number, type: 'first-half' | 'second-half' | 'full'}) => {
    setStatus(`读取文件: ${request.filename}`);
    
    try {
      // 获取OPFS中的ZIP文件
      const opfsRoot = await navigator.storage.getDirectory();
      const opfsZipFile = await opfsRoot.getFileHandle('extracted.zip');
      const file = await opfsZipFile.getFile();
      
      // 从服务器获取完整文件用于确定大小
      const response = await fetch(`http://localhost:3001/api/zip/extract/${encodeURIComponent(request.filename)}`);
      if (response.ok) {
        const fullData = await response.arrayBuffer();
        const fileSize = fullData.byteLength;
        
        let start = 0;
        let end = fileSize;
        
        if (request.type === 'first-half') {
          end = Math.floor(fileSize / 2);
        } else if (request.type === 'second-half') {
          start = Math.floor(fileSize / 2);
        }
        
        // 读取指定范围
        const rangeData = fullData.slice(start, end);
        
        // 发送数据到A页面
        sendMessageToA("fileRangeRead", {
          filename: request.filename,
          data: rangeData,
          range: { start, end },
          fullSize: fileSize
        });
        
        setStatus("文件读取完成");
      }
    } catch (error) {
      sendMessageToA("error", `读取文件失败: ${error}`);
      setStatus("读取失败");
    }
  };

  return (
    <div className="p-4 space-y-4 bg-gray-50 min-h-screen">
      <Card>
        <CardHeader>
          <CardTitle>页面B - ZIP处理服务</CardTitle>
          <CardDescription>
            处理ZIP文件的中央目录获取、文件提取和OPFS操作
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Badge variant={isConnected ? "default" : "secondary"}>
              {isConnected ? "✓ 已连接A页面" : "● 等待连接"}
            </Badge>
            <Badge variant="outline">
              状态: {status}
            </Badge>
          </div>
          
          <div className="mt-4 space-y-2 text-sm text-gray-600">
            <div>ZIP文件地址: {zipUrl}</div>
            <div>OPFS支持: {navigator.storage && 'getDirectory' in navigator.storage ? '✓' : '✗'}</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};