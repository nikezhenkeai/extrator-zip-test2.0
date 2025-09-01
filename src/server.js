const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3001;

// CORS配置 - 确保支持Range请求
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'HEAD', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Range', 'Accept-Ranges', 'Cache-Control'],
  exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'Content-Type']
}));

// 静态文件服务 - 提供ZIP文件，确保支持Range请求
app.use( express.static(path.join(__dirname, 'files'), {
  acceptRanges: true,
  cacheControl: false,
  etag: false
}));

// 确保files目录存在
const filesDir = path.join(__dirname, 'files');
if (!fs.existsSync(filesDir)) {
  fs.mkdirSync(filesDir);
}

// 健康检查端点
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    server: '简化的静态文件服务器',
    version: '2.0.0',
    note: '基于zip.js，无需ZIP解析API'
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 智能范围请求服务器启动成功！`);
  console.log(`📍 服务器地址: http://localhost:${PORT}`);
  console.log(`📁 ZIP文件地址: http://localhost:${PORT}/files/test.zip`);
  console.log(`🔍 健康检查: http://localhost:${PORT}/api/health`);
  console.log(`📦 特性:`);
  console.log(`   ✓ zip.js HttpRangeReader 支持`);
  console.log(`   ✓ HTTP Range 请求支持`);
  console.log(`   ✓ CORS 完整配置`);
  console.log(`   ✓ 智能按需文件下载`);
});

module.exports = app;