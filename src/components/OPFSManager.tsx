import React, { useState, useEffect } from "react";
import { Button } from "./ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { Alert, AlertDescription } from "./ui/alert";
import { Progress } from "./ui/progress";

interface OPFSFile {
  name: string;
  size: number;
  handle: FileSystemFileHandle;
  lastModified: number;
  type: string;
  path: string; // 完整路径
  isDirectory?: boolean;
}

interface OPFSDirectory {
  name: string;
  path: string;
  handle: FileSystemDirectoryHandle;
  children: (OPFSFile | OPFSDirectory)[];
}

interface OPFSStats {
  totalFiles: number;
  totalDirectories: number;
  totalSize: number;
  availableSpace?: number;
  usedSpace?: number;
}

interface ExtractedZipFile {
  path: string;
  content: string | ArrayBuffer;
  isDirectory: boolean;
}

export const OPFSManager: React.FC = () => {
  const [isSupported, setIsSupported] = useState(false);
  const [files, setFiles] = useState<OPFSFile[]>([]);
  const [directories, setDirectories] = useState<
    OPFSDirectory[]
  >([]);
  const [currentPath, setCurrentPath] = useState(""); // 当前浏览的路径
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName] = useState(
    "extracted-config.json",
  );
  const [fileContent, setFileContent] = useState(
    '{"test": "data", "timestamp": "' +
      new Date().toISOString() +
      '"}',
  );
  const [selectedFile, setSelectedFile] = useState<
    string | null
  >(null);
  const [fileData, setFileData] = useState<string>("");
  const [stats, setStats] = useState<OPFSStats>({
    totalFiles: 0,
    totalDirectories: 0,
    totalSize: 0,
  });
  const [uploadProgress, setUploadProgress] = useState(0);
  const [extractProgress, setExtractProgress] = useState(0);
  const [log, setLog] = useState<string[]>([]);

  const addLog = (message: string) => {
    setLog((prev) => [
      ...prev,
      `[${new Date().toLocaleTimeString()}] ${message}`,
    ]);
    console.log(message);
  };

  useEffect(() => {
    // 检查 OPFS 支持
    const supported =
      "storage" in navigator &&
      "getDirectory" in (navigator.storage || {});
    setIsSupported(supported);

    if (!supported) {
      addLog("❌ OPFS 不受支持 - 需要现代浏览器和 HTTPS 环境");
      addLog(
        "支持的浏览器: Chrome 86+, Firefox 111+, Safari 15.2+",
      );
    } else {
      addLog("✅ OPFS 支持检测成功");
      initializeOPFS();
    }
  }, []);

  // 初始化 OPFS
  const initializeOPFS = async () => {
    try {
      await loadFileList();
      addLog("🚀 OPFS 初始化完成");
    } catch (error) {
      addLog(`❌ OPFS 初始化失败: ${(error as Error).message}`);
    }
  };

  // 获取 OPFS 根目录
  const getOPFSRoot =
    async (): Promise<FileSystemDirectoryHandle> => {
      return await navigator.storage.getDirectory();
    };

  // 创建多层级目录
  const createDirectoryPath = async (
    path: string,
  ): Promise<FileSystemDirectoryHandle> => {
    const root = await getOPFSRoot();
    const pathParts = path
      .split("/")
      .filter((part) => part.length > 0);

    let currentDir = root;
    for (const part of pathParts) {
      currentDir = await currentDir.getDirectoryHandle(part, {
        create: true,
      });
    }

    return currentDir;
  };

  // 获取指定路径的目录句柄
  const getDirectoryHandle = async (
    path: string,
  ): Promise<FileSystemDirectoryHandle> => {
    if (!path) return getOPFSRoot();

    const root = await getOPFSRoot();
    const pathParts = path
      .split("/")
      .filter((part) => part.length > 0);

    let currentDir = root;
    for (const part of pathParts) {
      currentDir = await currentDir.getDirectoryHandle(part);
    }

    return currentDir;
  };

  // 保存数据到 OPFS（支持二进制和文本数据及路径）
  const saveToOPFS = async (
    filepath: string,
    content: string | ArrayBuffer | Blob,
    options?: { showProgress?: boolean },
  ) => {
    if (!isSupported) {
      addLog("❌ OPFS 不受支持");
      return null;
    }

    setIsLoading(true);
    setUploadProgress(0);

    try {
      addLog(`📤 开始保存文件: ${filepath}`);

      // 解析文件路径
      const pathParts = filepath
        .split("/")
        .filter((part) => part.length > 0);
      const filename = pathParts.pop() || filepath;
      const dirPath = pathParts.join("/");

      // 创建目录结构（如果需要）
      let targetDir: FileSystemDirectoryHandle;
      if (dirPath) {
        targetDir = await createDirectoryPath(dirPath);
        addLog(`📁 创建目录结构: ${dirPath}`);
      } else {
        targetDir = await getOPFSRoot();
      }

      // 创建或获取文件句柄
      const fileHandle = await targetDir.getFileHandle(
        filename,
        { create: true },
      );

      // 创建可写流
      const writable = await fileHandle.createWritable();

      if (
        options?.showProgress &&
        content instanceof ArrayBuffer
      ) {
        // 分块写入大文件以支持进度显示
        const chunkSize = 64 * 1024; // 64KB chunks
        const totalSize = content.byteLength;

        for (
          let offset = 0;
          offset < totalSize;
          offset += chunkSize
        ) {
          const chunk = content.slice(
            offset,
            Math.min(offset + chunkSize, totalSize),
          );
          await writable.write(chunk);

          const progress = Math.round(
            ((offset + chunk.byteLength) / totalSize) * 100,
          );
          setUploadProgress(progress);

          // 允许UI更新
          await new Promise((resolve) =>
            setTimeout(resolve, 1),
          );
        }
      } else {
        await writable.write(content);
        setUploadProgress(100);
      }

      await writable.close();

      const file = await fileHandle.getFile();
      addLog(
        `✅ 文件保存成功: ${filepath} (${formatFileSize(file.size)})`,
      );

      await loadFileList();
      return fileHandle;
    } catch (error) {
      addLog(`❌ 保存失败: ${(error as Error).message}`);
      console.error("OPFS 保存错误:", error);
      return null;
    } finally {
      setIsLoading(false);
      setUploadProgress(0);
    }
  };

  // 批量保存多个文件到 OPFS
  const saveBatchToOPFS = async (files: ExtractedZipFile[]) => {
    if (!isSupported) {
      addLog("❌ OPFS 不受支持");
      return;
    }

    setIsLoading(true);
    setExtractProgress(0);

    try {
      addLog(`🗂️ 开始批量保存 ${files.length} 个文件...`);

      const totalFiles = files.filter(
        (f) => !f.isDirectory,
      ).length;
      let processedFiles = 0;

      for (const file of files) {
        if (file.isDirectory) {
          // 创建目录
          await createDirectoryPath(file.path);
          addLog(`📁 创建目录: ${file.path}`);
        } else {
          // 保存文件
          const pathParts = file.path
            .split("/")
            .filter((part) => part.length > 0);
          const filename = pathParts.pop() || file.path;
          const dirPath = pathParts.join("/");

          let targetDir: FileSystemDirectoryHandle;
          if (dirPath) {
            targetDir = await createDirectoryPath(dirPath);
          } else {
            targetDir = await getOPFSRoot();
          }

          const fileHandle = await targetDir.getFileHandle(
            filename,
            { create: true },
          );
          const writable = await fileHandle.createWritable();
          await writable.write(file.content);
          await writable.close();

          processedFiles++;
          const progress = Math.round(
            (processedFiles / totalFiles) * 100,
          );
          setExtractProgress(progress);

          addLog(`💾 保存文件: ${file.path}`);
        }
      }

      addLog(`✅ 批量保存完成！共处理 ${totalFiles} 个文件`);
      await loadFileList();
    } catch (error) {
      addLog(`❌ 批量保存失败: ${(error as Error).message}`);
      console.error("OPFS 批量保存错误:", error);
    } finally {
      setIsLoading(false);
      setExtractProgress(0);
    }
  };

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (
      parseFloat((bytes / Math.pow(k, i)).toFixed(2)) +
      " " +
      sizes[i]
    );
  };

  // 从 OPFS 读取文件（支持不同格式和路径）
  const readFromOPFS = async (
    filepath: string,
    format: "text" | "arrayBuffer" | "blob" = "text",
  ): Promise<string | ArrayBuffer | Blob | null> => {
    if (!isSupported) return null;

    try {
      // 解析文件路径
      const pathParts = filepath
        .split("/")
        .filter((part) => part.length > 0);
      const filename = pathParts.pop() || filepath;
      const dirPath = pathParts.join("/");

      let targetDir: FileSystemDirectoryHandle;
      if (dirPath) {
        targetDir = await getDirectoryHandle(dirPath);
      } else {
        targetDir = await getOPFSRoot();
      }

      const fileHandle =
        await targetDir.getFileHandle(filename);
      const file = await fileHandle.getFile();

      let content: string | ArrayBuffer | Blob;
      switch (format) {
        case "arrayBuffer":
          content = await file.arrayBuffer();
          addLog(
            `📥 读取文件 (二进制): ${filepath} (${content.byteLength} bytes)`,
          );
          break;
        case "blob":
          content = file;
          addLog(
            `📥 读取文件 (Blob): ${filepath} (${file.size} bytes)`,
          );
          break;
        default:
          content = await file.text();
          addLog(
            `📥 读取文件 (文本): ${filepath} (${content.length} 字符)`,
          );
          console.log(`OPFS 文件内容 (${filepath}):`, content);
      }

      return content;
    } catch (error) {
      addLog(`❌ 读取失败: ${(error as Error).message}`);
      return null;
    }
  };

  // 递归加载文件和目录列表
  const loadFileList = async (basePath: string = "") => {
    if (!isSupported) return;

    try {
      const targetDir = basePath
        ? await getDirectoryHandle(basePath)
        : await getOPFSRoot();
      const fileList: OPFSFile[] = [];
      const dirList: OPFSDirectory[] = [];

      await loadDirectoryRecursive(
        targetDir,
        basePath,
        fileList,
        dirList,
      );

      // 按修改时间排序（最新的在前）
      fileList.sort((a, b) => b.lastModified - a.lastModified);

      setFiles(fileList);
      setDirectories(dirList);
      addLog(
        `📂 文件列表加载完成: ${fileList.length} 个文件, ${dirList.length} 个目录`,
      );

      // 更新统计信息
      const totalSize = fileList.reduce(
        (sum, file) => sum + file.size,
        0,
      );
      const newStats: OPFSStats = {
        totalFiles: fileList.length,
        totalDirectories: dirList.length,
        totalSize,
      };

      // 尝试获取存储配额信息
      if (
        "storage" in navigator &&
        "estimate" in navigator.storage
      ) {
        try {
          const estimate = await navigator.storage.estimate();
          if (estimate.quota && estimate.usage) {
            newStats.availableSpace =
              estimate.quota - estimate.usage;
            newStats.usedSpace = estimate.usage;
          }
        } catch (quotaError) {
          // 忽略配额获取失败
        }
      }

      setStats(newStats);
    } catch (error) {
      addLog(
        `❌ 加载文件列表失败: ${(error as Error).message}`,
      );
    }
  };

  // 递归加载目录内容
  const loadDirectoryRecursive = async (
    dirHandle: FileSystemDirectoryHandle,
    dirPath: string,
    fileList: OPFSFile[],
    dirList: OPFSDirectory[],
  ) => {
    try {
      for await (const [name, handle] of dirHandle.entries()) {
        const fullPath = dirPath ? `${dirPath}/${name}` : name;

        if (handle.kind === "file") {
          const file = await (
            handle as FileSystemFileHandle
          ).getFile();
          fileList.push({
            name,
            path: fullPath,
            size: file.size,
            handle: handle as FileSystemFileHandle,
            lastModified: file.lastModified,
            type: file.type || getFileType(name),
          });
        } else if (handle.kind === "directory") {
          const subDirList: OPFSDirectory[] = [];
          const subFileList: OPFSFile[] = [];

          await loadDirectoryRecursive(
            handle as FileSystemDirectoryHandle,
            fullPath,
            subFileList,
            subDirList,
          );

          dirList.push({
            name,
            path: fullPath,
            handle: handle as FileSystemDirectoryHandle,
            children: [...subFileList, ...subDirList],
          });

          // 将子文件和子目录添加到主列表
          fileList.push(...subFileList);
          dirList.push(...subDirList);
        }
      }
    } catch (error) {
      console.warn(`加载目录 ${dirPath} 失败:`, error);
    }
  };

  // 根据文件扩展名推断文件类型
  const getFileType = (filename: string): string => {
    const ext = filename.split(".").pop()?.toLowerCase();
    const typeMap: { [key: string]: string } = {
      json: "application/json",
      txt: "text/plain",
      html: "text/html",
      css: "text/css",
      js: "application/javascript",
      xml: "application/xml",
      zip: "application/zip",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
    };
    return typeMap[ext || ""] || "application/octet-stream";
  };

  // 删除文件或目录
  const deleteFileOrDirectory = async (filepath: string) => {
    if (!isSupported) return;

    try {
      // 解析文件路径
      const pathParts = filepath
        .split("/")
        .filter((part) => part.length > 0);
      const itemName = pathParts.pop() || filepath;
      const dirPath = pathParts.join("/");

      let targetDir: FileSystemDirectoryHandle;
      if (dirPath) {
        targetDir = await getDirectoryHandle(dirPath);
      } else {
        targetDir = await getOPFSRoot();
      }

      // 尝试删除，支持递归删除
      await targetDir.removeEntry(itemName, {
        recursive: true,
      });
      addLog(`🗑️ 删除成功: ${filepath}`);
      await loadFileList();

      // 如果删除的是当前选中的文件，清空选择
      if (selectedFile === filepath) {
        setSelectedFile(null);
        setFileData("");
      }
    } catch (error) {
      addLog(`❌ 删除失败: ${(error as Error).message}`);
    }
  };

  // 清空所有文件和目录
  const clearAllFiles = async () => {
    if (!isSupported) return;

    const confirmed = window.confirm(
      "确定要删除所有文件和目录吗？此操作不可恢复。",
    );
    if (!confirmed) return;

    try {
      const root = await getOPFSRoot();
      const itemsToDelete: string[] = [];

      for await (const [name, handle] of root.entries()) {
        itemsToDelete.push(name);
      }

      for (const itemName of itemsToDelete) {
        await root.removeEntry(itemName, { recursive: true });
      }

      addLog(`🧹 已清空所有内容 (${itemsToDelete.length} 项)`);
      await loadFileList();
      setSelectedFile(null);
      setFileData("");
    } catch (error) {
      addLog(`❌ 清空失败: ${(error as Error).message}`);
    }
  };

  // 更新存储统计
  const updateStats = async () => {
    if (!isSupported) return;

    try {
      // 重新计算当前文件列表的统计
      const currentFiles =
        files.length > 0 ? files : await getCurrentFileList();
      const totalSize = currentFiles.reduce(
        (sum, file) => sum + file.size,
        0,
      );

      const newStats: OPFSStats = {
        totalFiles: currentFiles.length,
        totalSize,
      };

      // 尝试获取存储配额信息（如果支持）
      if (
        "storage" in navigator &&
        "estimate" in navigator.storage
      ) {
        const estimate = await navigator.storage.estimate();
        if (estimate.quota && estimate.usage) {
          newStats.availableSpace =
            estimate.quota - estimate.usage;
          newStats.usedSpace = estimate.usage;
        }
      }

      setStats(newStats);
    } catch (error) {
      console.warn("无法获取存储统计:", error);
    }
  };

  // 获取当前文件列表（不更新 state）
  const getCurrentFileList = async (): Promise<OPFSFile[]> => {
    if (!isSupported) return [];

    try {
      const root = await getOPFSRoot();
      const fileList: OPFSFile[] = [];

      for await (const [name, handle] of root.entries()) {
        if (handle.kind === "file") {
          const file = await (
            handle as FileSystemFileHandle
          ).getFile();
          fileList.push({
            name,
            size: file.size,
            handle: handle as FileSystemFileHandle,
            lastModified: file.lastModified,
            type: file.type || getFileType(name),
          });
        }
      }

      return fileList;
    } catch (error) {
      return [];
    }
  };

  // 读取并显示文件内容
  const viewFile = async (filepath: string) => {
    const content = await readFromOPFS(filepath, "text");
    if (content) {
      setSelectedFile(filepath);
      setFileData(content as string);
    }
  };

  // 下载文件
  const downloadFile = async (filepath: string) => {
    try {
      const blob = (await readFromOPFS(
        filepath,
        "blob",
      )) as Blob;
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filepath.split("/").pop() || "download";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        addLog(`📥 文件下载: ${filepath}`);
      }
    } catch (error) {
      addLog(`❌ 下载失败: ${(error as Error).message}`);
    }
  };

  // 从 ZIP 解压所有文件到 OPFS
  const extractZipToOPFS = async () => {
    if (!isSupported) {
      addLog("❌ OPFS 不受支持");
      return;
    }

    setIsLoading(true);
    setExtractProgress(0);

    try {
      // 获取可用的服务器 API
      const realServerAPI = (window as any).realServerAPI;
      const localServerAPI = (window as any).localServerAPI;
      const mockAPI = (window as any).mockServerAPI;

      let zipArrayBuffer: ArrayBuffer;

      if (realServerAPI) {
        addLog("🌐 从真实服务器获取 ZIP 文件...");
        const zipUrl = realServerAPI.getZipUrl();
        const response = await fetch(zipUrl);
        zipArrayBuffer = await response.arrayBuffer();
      } else if (localServerAPI) {
        addLog("🔧 从本地服务器获取 ZIP 文件...");
        const zipUrl = localServerAPI.getZipUrl();
        const response = await fetch(zipUrl);
        zipArrayBuffer = await response.arrayBuffer();
      } else if (mockAPI) {
        addLog("🎭 从模拟服务器获取 ZIP 文件...");
        zipArrayBuffer = mockAPI.getFullZip();
      } else {
        throw new Error("没有可用的服务器");
      }

      addLog(
        `📦 ZIP 文件加载完成 (${formatFileSize(zipArrayBuffer.byteLength)})`,
      );
      setExtractProgress(20);

      // 使用 JSZip 解析
      const JSZip = (await import("jszip")).default;
      const zip = await JSZip.loadAsync(zipArrayBuffer);
      const fileEntries = Object.entries(zip.files);

      addLog(`🗂️ 发现 ${fileEntries.length} 个条目`);
      setExtractProgress(40);

      // 准备文件列表
      const extractedFiles: ExtractedZipFile[] = [];

      for (let i = 0; i < fileEntries.length; i++) {
        const [path, zipEntry] = fileEntries[i];

        if (zipEntry.dir) {
          // 这是一个目录
          extractedFiles.push({
            path: path.replace(/\/$/, ""), // 移除末尾的斜杠
            content: "",
            isDirectory: true,
          });
        } else {
          // 这是一个文件
          const content = await zipEntry.async("string");
          extractedFiles.push({
            path,
            content,
            isDirectory: false,
          });
        }

        // 更新进度
        const progress =
          40 + Math.round((i / fileEntries.length) * 40);
        setExtractProgress(progress);
      }

      addLog(
        `📋 准备保存 ${extractedFiles.filter((f) => !f.isDirectory).length} 个文件和 ${extractedFiles.filter((f) => f.isDirectory).length} 个目录`,
      );
      setExtractProgress(80);

      // 批量保存到 OPFS
      await saveBatchToOPFS(extractedFiles);
      setExtractProgress(100);

      addLog("🎉 ZIP 文件解压完成！");

      // 打印完整的文件结构
      console.log("=== ZIP 文件完整结构 ===");
      const printZipStructure = (files: ExtractedZipFile[]) => {
        const sortedFiles = files.sort((a, b) =>
          a.path.localeCompare(b.path),
        );
        for (const file of sortedFiles) {
          const indent = "  ".repeat(
            file.path.split("/").length - 1,
          );
          const icon = file.isDirectory ? "📁" : "📄";
          const size = file.isDirectory
            ? ""
            : ` (${file.content.toString().length} chars)`;
          console.log(
            `${indent}${icon} ${file.path.split("/").pop()}${size}`,
          );
        }
      };
      printZipStructure(extractedFiles);
    } catch (error) {
      addLog(`❌ ZIP 解压失败: ${(error as Error).message}`);
      console.error("ZIP 解压错误:", error);
    } finally {
      setIsLoading(false);
      setExtractProgress(0);
    }
  };
  const test = async () => {
    console.log(await readFromOPFS("base"));
  };
  // 从本地文件上传到 OPFS
  const uploadFile = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target?.result;
      if (content) {
        await saveToOPFS(file.name, content as ArrayBuffer, {
          showProgress: true,
        });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // 渲染文件树结构
  const renderFileTree = (
    items: (OPFSFile | OPFSDirectory)[],
    depth: number = 0,
  ): React.ReactNode => {
    return items.map((item) => {
      const indent = depth * 20;
      const isFile = "size" in item;

      return (
        <div
          key={item.path}
          style={{ marginLeft: `${indent}px` }}
        >
          <div className="flex items-center justify-between p-2 bg-gray-50 rounded mb-1">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm">
                  {isFile ? "📄" : "📁"} {item.name}
                </span>
                {isFile && (
                  <Badge variant="outline" className="text-xs">
                    {(item as OPFSFile).type.split("/")[0]}
                  </Badge>
                )}
              </div>
              <div className="text-xs text-gray-500">
                {isFile
                  ? `${formatFileSize((item as OPFSFile).size)} • ${new Date((item as OPFSFile).lastModified).toLocaleString("zh-CN")}`
                  : `目录 • ${(item as OPFSDirectory).children.length} 项`}
              </div>
            </div>
            <div className="flex gap-1 ml-2">
              {isFile && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => viewFile(item.path)}
                    title="查看内容"
                  >
                    👁️
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadFile(item.path)}
                    title="下载文件"
                  >
                    📥
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="destructive"
                onClick={() => deleteFileOrDirectory(item.path)}
                title={isFile ? "删除文件" : "删除目录"}
              >
                🗑️
              </Button>
            </div>
          </div>
          {!isFile &&
            (item as OPFSDirectory).children.length > 0 && (
              <div className="ml-2">
                {renderFileTree(
                  (item as OPFSDirectory).children,
                  depth + 1,
                )}
              </div>
            )}
        </div>
      );
    });
  };

  // 暴露增强的 API 给其他组件
  useEffect(() => {
    (window as any).opfsAPI = {
      save: saveToOPFS,
      saveBatch: saveBatchToOPFS,
      read: readFromOPFS,
      list: loadFileList,
      delete: deleteFileOrDirectory,
      clear: clearAllFiles,
      extractZip: extractZipToOPFS,
      stats: () => stats,
      isSupported: () => isSupported,
      formatFileSize,
      download: downloadFile,
    };
  }, [isSupported, stats]);

  // 演示跨域通信
  const demonstrateCrossOriginCommunication = () => {
    // 模拟向框架页面发送文件句柄
    const message = {
      type: "FILE_HANDLE_READY",
      origin: window.location.origin,
      fileName: fileName,
      timestamp: Date.now(),
    };

    addLog("模拟向框架页面发送消息");
    console.log("跨域通信消息:", message);

    // 在实际应用中，这里会使用 postMessage 与父框架通信
    if (window.parent !== window) {
      window.parent.postMessage(message, "*");
      addLog("消息已发送到父框架");
    } else {
      addLog("当前在顶级窗口，无法演示跨域通信");
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>OPFS 文件管理器</CardTitle>
        <CardDescription>
          管理 Origin Private File System 中的文件
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span>OPFS 支持:</span>
          <Badge
            variant={isSupported ? "default" : "destructive"}
          >
            {isSupported ? "支持" : "不支持"}
          </Badge>
        </div>

        {!isSupported && (
          <Alert>
            <AlertDescription>
              <div className="space-y-2">
                <p>
                  <strong>OPFS 不受支持</strong>
                </p>
                <p>原因可能是：</p>
                <ul className="text-sm space-y-1 ml-4">
                  <li>
                    • 浏览器版本过旧 (需要 Chrome 86+, Firefox
                    111+, Safari 15.2+)
                  </li>
                  <li>
                    • 不是 HTTPS 环境 (本地开发环境 localhost
                    也支持)
                  </li>
                  <li>• 浏览器禁用了相关功能</li>
                </ul>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {isSupported && (
          <>
            {/* 存储统计 */}
            <div className="p-3 bg-blue-50 rounded-lg">
              <h4 className="font-medium mb-2">📊 存储统计</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  文件数量: <strong>{stats.totalFiles}</strong>
                </div>
                <div>
                  目录数量:{" "}
                  <strong>{stats.totalDirectories}</strong>
                </div>
                <div>
                  总大小:{" "}
                  <strong>
                    {formatFileSize(stats.totalSize)}
                  </strong>
                </div>
                {stats.usedSpace && (
                  <div>
                    已用空间:{" "}
                    <strong>
                      {formatFileSize(stats.usedSpace)}
                    </strong>
                  </div>
                )}
                {stats.availableSpace && (
                  <div>
                    可用空间:{" "}
                    <strong>
                      {formatFileSize(stats.availableSpace)}
                    </strong>
                  </div>
                )}
              </div>
            </div>

            {/* 文件操作区 */}
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="文件名 (如: config.json)"
                  className="flex-1"
                />
                <Button
                  onClick={() =>
                    saveToOPFS(fileName, fileContent)
                  }
                  disabled={isLoading}
                >
                  {isLoading ? "保存中..." : "保存"}
                </Button>
              </div>

              <Textarea
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                placeholder="文件内容..."
                rows={3}
              />

              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>上传进度</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} />
                </div>
              )}

              {extractProgress > 0 && extractProgress < 100 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>解压进度</span>
                    <span>{extractProgress}%</span>
                  </div>
                  <Progress value={extractProgress} />
                </div>
              )}

              <div className="flex gap-2 flex-wrap">
                <Button
                  onClick={extractZipToOPFS}
                  disabled={isLoading}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {isLoading
                    ? "解压中..."
                    : "📦 解压整个ZIP到OPFS"}
                </Button>
                <Button
                  variant="outline"
                  onClick={loadFileList}
                  disabled={isLoading}
                >
                  🔄 刷新列表
                </Button>
                <label className="cursor-pointer">
                  <Button
                    variant="outline"
                    disabled={isLoading}
                    onClick={test}
                  >
                    <span>📤 上传文件</span>
                  </Button>
                  <input
                    type="file"
                    className="hidden"
                    onChange={uploadFile}
                    disabled={isLoading}
                  />
                </label>
                <Button
                  onClick={demonstrateCrossOriginCommunication}
                  variant="outline"
                >
                  📡 演示通信
                </Button>
                {(files.length > 0 ||
                  directories.length > 0) && (
                  <Button
                    onClick={clearAllFiles}
                    variant="destructive"
                    size="sm"
                  >
                    🗑️ 清空所有
                  </Button>
                )}
              </div>
            </div>

            {/* 文件和目录列表 */}
            <div className="space-y-2">
              <h4>
                📂 OPFS 内容 ({files.length} 个文件,{" "}
                {directories.length} 个目录):
              </h4>
              {files.length === 0 &&
              directories.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>暂无内容</p>
                  <p className="text-xs mt-1">
                    可以通过"解压整个ZIP到OPFS"按钮或上传文件来添加内容
                  </p>
                </div>
              ) : (
                <div className="space-y-1 max-h-64 overflow-y-auto border rounded-lg p-2">
                  {/* 渲染根级目录和文件 */}
                  {directories
                    .filter((dir) => !dir.path.includes("/"))
                    .map((dir) => renderFileTree([dir]))}
                  {files
                    .filter((file) => !file.path.includes("/"))
                    .map((file) => renderFileTree([file]))}
                </div>
              )}
            </div>

            {/* 文件内容查看器 */}
            {selectedFile && (
              <div className="space-y-2">
                <h4>📄 文件内容: {selectedFile}</h4>
                <Textarea
                  value={fileData}
                  readOnly
                  rows={8}
                  className="font-mono text-xs"
                  placeholder="文件内容将显示在这里..."
                />
              </div>
            )}
          </>
        )}

        {/* 操作日志 */}
        {log.length > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <h4>📋 OPFS 操作日志:</h4>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLog([])}
              >
                清空日志
              </Button>
            </div>
            <div className="bg-black text-green-400 p-3 rounded font-mono text-xs max-h-40 overflow-y-auto">
              {log.map((entry, index) => (
                <div key={index} className="mb-1">
                  {entry}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};