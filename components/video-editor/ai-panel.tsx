"use client"

import { useEditor } from "./editor-context"
import { Button } from "@/components/ui/button"
import { Sparkles, Loader2, Check, Wand2 } from "lucide-react"

function formatTimeShort(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, "0")}`
}

export function AIPanel() {
  const {
    hasSelection,
    selectionStart,
    selectionEnd,
    prompt,
    setPrompt,
    generate,
    isGenerating,
    modifications,
    videoUrl,
  } = useEditor()

  const canGenerate = hasSelection && prompt.trim().length > 0 && !isGenerating

  return (
    <aside className="w-[340px] bg-card border-l flex flex-col shrink-0">
      {/* Header */}
      <div className="h-12 flex items-center px-4 border-b shrink-0">
        <Wand2 className="w-4 h-4 text-primary mr-2" />
        <span className="text-sm font-semibold">AI 视频生成</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4 min-h-0">
        {!videoUrl ? (
          <EmptyState message="请先导入视频" sub="支持 MP4、WebM 等格式" />
        ) : !hasSelection ? (
          <EmptyState
            message="在时间轴上选择区间"
            sub="拖动鼠标选择想要 AI 修改的片段"
          />
        ) : (
          <>
            {/* Selection info */}
            <div className="rounded-lg bg-secondary p-3 space-y-1">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                选中区间
              </div>
              <div className="text-sm font-mono font-semibold">
                {formatTimeShort(selectionStart!)}
                <span className="text-muted-foreground mx-1.5">&rarr;</span>
                {formatTimeShort(selectionEnd!)}
                <span className="text-muted-foreground font-normal text-xs ml-2">
                  ({(selectionEnd! - selectionStart!).toFixed(1)}s)
                </span>
              </div>
            </div>

            {/* Prompt input */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                描述你想要的画面
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="例如：将背景替换为日落海滩，保持人物动作不变..."
                className="w-full h-28 bg-input border rounded-lg px-3 py-2.5 text-sm resize-none placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                disabled={isGenerating}
              />
            </div>

            {/* Style options */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                风格预设
              </label>
              <div className="flex flex-wrap gap-1.5">
                {["写实", "动漫", "电影质感", "赛博朋克", "水彩"].map(
                  (style) => (
                    <button
                      key={style}
                      className="px-2.5 py-1 text-xs rounded-md bg-secondary text-secondary-foreground hover:bg-muted transition-colors"
                    >
                      {style}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Generate button */}
            <Button
              variant="glow"
              className="w-full"
              onClick={generate}
              disabled={!canGenerate}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  AI 生成中...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  生成视频
                </>
              )}
            </Button>
          </>
        )}

        {/* Modifications history */}
        {modifications.length > 0 && (
          <div className="space-y-2 pt-3 border-t">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
              修改历史
            </div>
            {modifications.map((mod) => (
              <div
                key={mod.id}
                className="rounded-lg bg-secondary p-3 space-y-1.5 animate-fade-in"
              >
                <div className="flex items-center gap-2">
                  {mod.status === "generating" ? (
                    <Loader2 className="w-3 h-3 text-primary animate-spin shrink-0" />
                  ) : (
                    <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                  )}
                  <span className="text-xs font-mono text-muted-foreground">
                    {formatTimeShort(mod.start)} - {formatTimeShort(mod.end)}
                  </span>
                  <span className="text-[10px] ml-auto text-muted-foreground/60">
                    {mod.status === "generating" ? "生成中" : "已完成"}
                  </span>
                </div>
                <p className="text-xs text-foreground/80 line-clamp-2">
                  {mod.prompt}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}

function EmptyState({ message, sub }: { message: string; sub: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center mb-3">
        <Sparkles className="w-5 h-5 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium text-foreground/80">{message}</p>
      <p className="text-xs mt-1 text-muted-foreground">{sub}</p>
    </div>
  )
}
