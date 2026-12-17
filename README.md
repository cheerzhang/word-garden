# 词间 · 荷兰语 B2

可安装到手机桌面的背单词 PWA，使用原生 HTML、CSS、JavaScript，无需安装依赖。

## 功能

- 40 个荷兰语示例词，含中文释义和荷兰语例句
- 翻卡、设备语音发音、间隔复习和每日新词目标
- 本地学习进度、JSON 词表导入与备份导出
- Service Worker 离线缓存和手机桌面安装

## 本地运行

```sh
python3 -m http.server 8000 
```

打开 http://localhost:8000 。部署时直接托管仓库根目录，需要 HTTPS 才能安装 PWA 和使用离线缓存。

## 数据

学习记录仅保存在当前浏览器的 localStorage 中，不会上传至 GitHub。更换设备或网站地址前，请在“设置与备份”中导出备份，再到新地址导入。内置词表为练习示例，并非官方完整 B2 词库。发音取决于设备提供的荷兰语语音。

## 网站

https://cheerzhang.github.io/word-garden/

GitHub Pages 从 `main` 分支根目录发布，推送修改后会自动更新。
