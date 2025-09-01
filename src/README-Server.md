# 智能ZIP提取系统 - 服务器启动指南

这个项目包含一个真实的Node.js服务器，用于处理ZIP文件的智能范围请求和文件提取。

## 🚀 快速启动

### 1. 安装依赖
```bash
npm install
```

### 2. 启动Node.js服务器
```bash
npm start
```

服务器将在 `http://localhost:3001` 启动

### 3. 访问应用
在浏览器中访问主应用，B页面会自动连接到Node.js服务器。

## 📋 服务器API端点

| 端点 | 方法 | 描述 |
|------|------|------|
| `/api/health` | GET | 健康检查 |
| `/api/zip/info` | GET | ZIP文件信息 |
| `/api/zip/entries` | GET | ZIP文件列表 |
| `/api/zip/extract/:filename` | GET | 提取特定文件 |
| `/api/zip/raw` | GET | ZIP原始数据（支持范围请求） |

## 🔧 技术特性

### ZIP智能解析
- **中央目录解析**: 服务器读取ZIP末尾的中央目录记录
- **文件索引**: 建立文件名到位置的映射表
- **范围请求**: 支持HTTP Range header进行部分内容请求

### 文件提取
- **按需提取**: 只提取用户请求的文件，不下载整个ZIP
- **解压处理**: 支持无压缩(0)和Deflate(8)压缩方法
- **类型识别**: 自动识别JSON、TXT等文件类型

### CORS支持
- **跨域访问**: 配置CORS允许浏览器跨域请求
- **范围请求头**: 暴露必要的HTTP头部信息

## 📦 示例ZIP文件

服务器启动时会自动创建一个示例ZIP文件，包含：

```
sample.zip
├── config/
│   ├── app.json          # 应用配置
│   └── database.json     # 数据库配置
├── docs/
│   └── readme.txt        # 文档文件
└── assets/
    └── data.json         # 示例数据
```

## 🌐 系统架构

```
[页面A] ←→ PostMessage ←→ [页面B (iframe)]
                                ↓
                         HTTP Requests
                                ↓
                         [Node.js服务器:3001]
                                ↓
                         [ZIP文件处理]
```

## 🛠️ 开发调试

### 查看服务器日志
服务器启动后会显示：
- 启动状态和端点信息
- ZIP文件创建进度
- API请求日志

### 测试API
```bash
# 检查服务器健康状态
curl http://localhost:3001/api/health

# 获取ZIP文件信息
curl http://localhost:3001/api/zip/info

# 获取文件列表
curl http://localhost:3001/api/zip/entries

# 提取特定文件
curl http://localhost:3001/api/zip/extract/config/app.json
```

## 📈 性能优势

对比传统方法：

| 方法 | 网络传输 | 内存使用 | 处理时间 |
|------|----------|----------|----------|
| **传统下载** | 整个ZIP文件 | 完整文件大小 | 长 |
| **智能范围请求** | 仅目标文件 | 最小必需 | 短 ✅ |

**实际效果**：
- 100MB ZIP文件，提取1KB配置文件
- 传统方法：下载100MB
- 智能方法：下载 < 2KB（中央目录 + 文件内容）
- **节省99%+的带宽和时间** 🎉

## 🚨 故障排除

### 服务器连接失败
1. 确认Node.js服务器已启动：`npm start`
2. 检查端口3001是否被占用
3. 查看浏览器控制台的错误信息

### CORS错误
- 服务器已配置CORS，如仍有问题请检查浏览器安全策略

### ZIP文件错误
- 服务器会自动创建示例ZIP文件
- 如需使用自定义ZIP文件，请替换 `sample.zip`

## 🎯 生产部署

在生产环境中：
1. 使用环境变量配置服务器地址
2. 添加身份验证和访问控制
3. 实施适当的错误处理和日志记录
4. 考虑使用CDN加速ZIP文件访问

## 📝 注意事项

- 本演示使用localhost，生产环境需要配置实际域名
- ZIP文件大小和复杂度会影响解析性能
- 建议对大型ZIP文件实施缓存机制