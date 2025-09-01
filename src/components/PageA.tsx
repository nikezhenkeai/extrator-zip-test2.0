import React, { useState, useEffect, useRef } from 'react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from './ui/card'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { Alert, AlertDescription } from './ui/alert'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './ui/table'
import { Textarea } from './ui/textarea'

interface ZipFileEntry {
  filename: string
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
  compressionMethod: number
  crc32: number
  isDirectory: boolean
}

interface ZipCentralDirectory {
  entries: ZipFileEntry[]
  totalEntries: number
  centralDirOffset: number
  centralDirSize: number
}

interface WrittenFile {
  filename: string
  size: number
  path: string
}

interface MessageFromB {
  type:
    | 'log'
    | 'centralDirectoryReceived'
    | 'fileWritten'
    | 'fileRangeRead'
    | 'error'
  data?: any
}

export const PageA: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false)
  const [centralDirectory, setCentralDirectory] =
    useState<ZipCentralDirectory | null>(null)
  const [sortedEntries, setSortedEntries] = useState<ZipFileEntry[]>([])
  const [writtenFiles, setWrittenFiles] = useState<WrittenFile[]>([])
  const [fileContent, setFileContent] = useState<{
    filename: string
    content: any
    type: string
  } | null>(null)
  const [isExtracting, setIsExtracting] = useState(false)

  const iframeRef = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    // 监听来自B页面的消息
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== 'http://localhost:3001') return // 安全检查，确保消息来自可信源
      const message: MessageFromB = event.data
      console.log('收到B页面消息:', message)

      switch (message.type) {
        case 'centralDirectoryReceived':
          handleCentralDirectoryReceived(message.data)
          break
        case 'fileWritten':
          handleFileWritten(message.data)
          break
        case 'fileRangeRead':
          handleFileRangeRead(message.data)
          break
        case 'error':
          console.error('B页面错误:', message.data)
          break
      }
    }

    window.addEventListener('message', handleMessage)

    // iframe加载完成后初始化连接
    const handleIframeLoad = () => {
      setTimeout(() => {
        sendMessageToB('init')
        setIsConnected(true)
      }, 500)
    }

    const iframe = iframeRef.current
    if (iframe) {
      iframe.addEventListener('load', handleIframeLoad)
    }

    return () => {
      window.removeEventListener('message', handleMessage)
      if (iframe) {
        iframe.removeEventListener('load', handleIframeLoad)
      }
    }
  }, [])

  // 发送消息到B页面
  const sendMessageToB = (type: string, data?: any) => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        { type, data },
        'http://localhost:3001'
      )
    }
  }

  // 处理中央目录接收
  const handleCentralDirectoryReceived = (centralDir: ZipCentralDirectory) => {
    setCentralDirectory(centralDir)

    // 按文件大小排序，小的在前
    const fileEntries = centralDir.entries.filter((entry) => !entry.isDirectory)
    const sorted = [...fileEntries].sort(
      (a, b) => a.uncompressedSize - b.uncompressedSize
    )
    setSortedEntries(sorted)
  }

  // 处理文件写入通知
  const handleFileWritten = (fileInfo: WrittenFile) => {
    setWrittenFiles((prev) => [...prev, fileInfo])
  }

  // 处理文件范围读取结果
  const handleFileRangeRead = (result: {
    filename: string
    data: ArrayBuffer
    range: { start: number; end: number }
    fullSize: number
  }) => {
    const { filename, data } = result

    // 根据文件类型处理数据
    if (
      filename.endsWith('.txt') ||
      filename.endsWith('.json') ||
      filename.endsWith('.md')
    ) {
      // 文本文件
      const text = new TextDecoder().decode(data)
      setFileContent({ filename, content: text, type: 'text' })
    } else if (
      filename.endsWith('.jpg') ||
      filename.endsWith('.jpeg') ||
      filename.endsWith('.png') ||
      filename.endsWith('.gif')
    ) {
      // 图片文件
      const blob = new Blob([data])
      const url = URL.createObjectURL(blob)
      setFileContent({ filename, content: url, type: 'image' })
    } else if (
      filename.endsWith('.mp4') ||
      filename.endsWith('.webm') ||
      filename.endsWith('.ogg')
    ) {
      // 视频文件
      const blob = new Blob([data])
      const url = URL.createObjectURL(blob)
      setFileContent({ filename, content: url, type: 'video' })
    } else {
      // 其他文件显示为十六进制
      const hex = Array.from(new Uint8Array(data))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ')
      setFileContent({ filename, content: hex, type: 'hex' })
    }
  }

  // 获取中央目录
  const handleGetCentralDirectory = () => {
    sendMessageToB('getCentralDirectory')
  }

  // 开始提取文件
  const handleExtractFiles = () => {
    if (sortedEntries.length > 0) {
      setIsExtracting(true)
      setWrittenFiles([])
      sendMessageToB('extractFiles', { entries: sortedEntries })
    }
  }

  // 读取文件内容
  const handleReadFile = (
    filename: string,
    type: 'first-half' | 'second-half' | 'full'
  ) => {
    sendMessageToB('readFileRange', { filename, type })
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div className="grid grid-cols-2 gap-6 h-screen p-4">
      {/* 左侧：A页面控制区 */}
      <div className="space-y-4 overflow-y-auto">
        {/* 页面标题 */}
        <Card>
          <CardHeader>
            <CardTitle>页面A - 主控制页面</CardTitle>
            <CardDescription>跨域ZIP文件处理和OPFS操作控制中心</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <Badge variant={isConnected ? 'default' : 'secondary'}>
                {isConnected ? '✓ 已连接' : '● 连接中'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* 使用说明 */}
        <Alert>
          <AlertDescription>
            <strong>🚀 智能范围请求架构:</strong>
            使用zip.js的HttpRangeReader实现真正的智能范围请求，只下载ZIP中央目录和需要的文件部分，无需下载整个ZIP。
            请先运行 <code className="bg-gray-100 px-1 rounded">
              npm start
            </code>{' '}
            启动静态文件服务器。
          </AlertDescription>
        </Alert>

        {/* 操作按钮 */}
        <Card>
          <CardHeader>
            <CardTitle>操作控制</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              onClick={handleGetCentralDirectory}
              disabled={!isConnected}
              className="w-full"
            >
              1. 获取ZIP中央目录
            </Button>

            <Button
              onClick={handleExtractFiles}
              disabled={!centralDirectory || isExtracting}
              className="w-full"
            >
              2. 提取文件到OPFS
            </Button>

            {centralDirectory && (
              <div className="text-sm text-gray-600">
                发现 {sortedEntries.length} 个文件（已按大小排序）
              </div>
            )}
          </CardContent>
        </Card>

        {/* 中央目录信息 */}
        {centralDirectory && (
          <Card>
            <CardHeader>
              <CardTitle>ZIP文件列表（按大小排序）</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="max-h-60 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>文件名</TableHead>
                      <TableHead>大小</TableHead>
                      <TableHead>位置</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedEntries.map((entry, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-mono text-xs">
                          {entry.filename}
                        </TableCell>
                        <TableCell>
                          {formatFileSize(entry.uncompressedSize)}
                        </TableCell>
                        <TableCell>{entry.localHeaderOffset}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 已写入文件列表 */}
        {writtenFiles.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>已写入OPFS的文件</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {writtenFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 bg-gray-50 rounded"
                  >
                    <div className="flex-1">
                      <div className="font-mono text-sm">{file.filename}</div>
                      <div className="text-xs text-gray-600">
                        {formatFileSize(file.size)} - {file.path}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleReadFile(file.filename, 'first-half')
                        }
                      >
                        前半部分
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleReadFile(file.filename, 'second-half')
                        }
                      >
                        后半部分
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReadFile(file.filename, 'full')}
                      >
                        完整文件
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 文件内容展示 */}
        {fileContent && (
          <Card>
            <CardHeader>
              <CardTitle>文件内容: {fileContent.filename}</CardTitle>
            </CardHeader>
            <CardContent>
              {fileContent.type === 'text' && (
                <Textarea
                  value={fileContent.content}
                  readOnly
                  className="min-h-40 font-mono text-xs"
                />
              )}
              {fileContent.type === 'image' && (
                <img
                  src={fileContent.content}
                  alt={fileContent.filename}
                  className="max-w-full h-auto"
                />
              )}
              {fileContent.type === 'video' && (
                <video
                  src={fileContent.content}
                  controls
                  className="max-w-full h-auto"
                />
              )}
              {fileContent.type === 'hex' && (
                <Textarea
                  value={fileContent.content}
                  readOnly
                  className="min-h-40 font-mono text-xs"
                  placeholder="十六进制数据"
                />
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* 右侧：B页面iframe */}
      <div className="border-l border-gray-200">
        <iframe
          ref={iframeRef}
          src="http://localhost:3001"
          className="w-full h-full border-0 rounded-lg"
          title="页面B - ZIP处理服务"
        />
      </div>
    </div>
  )
}
