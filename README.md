# NextCut

基于 Next.js 14 + React 18 的前端视频编辑器原型，支持视频导入、时间轴选区、AI 生成流程演示、撤销重做和导出进度模拟。
![alt text](assets/image.png)

## 功能概览

- 视频导入：支持从工具栏选择文件，或在预览区拖拽导入视频
- 预览控制：播放/暂停、快进快退、静音切换、时间码显示
- 时间轴编辑：支持拖拽创建选区、移动选区、双击清除、滚轮缩放
- 轨道可视化：视频缩略图按优先级增量生成，音频波形实时绘制
- AI 面板：输入提示词并对选区触发生成（当前为前端模拟）
- 历史记录：支持撤销/重做选区、提示词与修改记录变更
- 导出流程：展示导出进度条（当前为前端模拟）

## 技术栈

- Next.js 14
- React 18
- TypeScript
- Tailwind CSS
- lucide-react

## 快速开始

```bash
npm install
npm run dev
```

浏览器访问：`http://localhost:3000`

## 可用脚本

```bash
npm run dev     # 启动开发环境
npm run build   # 构建生产版本
npm run start   # 启动生产服务
npm run lint    # 代码检查
```

## 项目结构

```text
app/
  page.tsx                          # 编辑器页面入口
components/
  video-editor/
    editor-context.tsx              # 全局编辑器状态与操作
    toolbar.tsx                     # 顶部工具栏（导入、撤销重做、导出）
    video-preview.tsx               # 视频预览与播放控制
    timeline.tsx                    # 时间轴、选区、缩略图、波形
    ai-panel.tsx                    # AI 生成面板与修改历史
```

## 当前实现说明

当前项目重点在交互与可视化体验，以下能力为模拟实现：

- AI 生成：使用定时器模拟生成状态与完成结果
- 视频导出：使用定时器模拟导出进度

如果后续接入真实能力，建议增加：

- 后端任务队列与状态轮询（AI 生成/转码）
- 媒体处理链路（如 FFmpeg 或云端媒体服务）
- 持久化工程文件与版本管理

## License

仅供学习与原型验证使用。
