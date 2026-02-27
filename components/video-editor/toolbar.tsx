"use client"

import { useEditor } from "./editor-context"
import { Button } from "@/components/ui/button"
import { Upload, Undo2, Redo2, Download, Film } from "lucide-react"
import { useRef } from "react"

export function Toolbar() {
  const {
    setVideoFile,
    exportVideo,
    videoFile,
    isExporting,
    exportProgress,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useEditor()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImport = () => fileInputRef.current?.click()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith("video/")) {
      setVideoFile(file)
    }
  }

  return (
    <header className="h-12 bg-card border-b flex items-center px-3 gap-2 shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-2 mr-3">
        <div className="w-7 h-7 rounded-md gradient-primary flex items-center justify-center">
          <Film className="w-4 h-4 text-primary-foreground" />
        </div>
        <span className="font-bold text-sm gradient-primary-text tracking-tight">
          NextCut
        </span>
      </div>

      <div className="h-5 w-px bg-border" />

      {/* Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <Button variant="toolbar" size="sm" onClick={handleImport}>
        <Upload className="w-3.5 h-3.5 mr-1.5" />
        导入视频
      </Button>

      <div className="h-5 w-px bg-border" />

      {/* Undo / Redo */}
      <Button
        variant="toolbar"
        size="icon"
        className="w-8 h-8"
        title="撤销"
        onClick={undo}
        disabled={!videoFile || !canUndo}
      >
        <Undo2 className="w-3.5 h-3.5" />
      </Button>
      <Button
        variant="toolbar"
        size="icon"
        className="w-8 h-8"
        title="重做"
        onClick={redo}
        disabled={!videoFile || !canRedo}
      >
        <Redo2 className="w-3.5 h-3.5" />
      </Button>

      <div className="flex-1" />

      {/* Export */}
      {isExporting ? (
        <div className="flex items-center gap-2.5">
          <div className="w-32 h-1.5 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full gradient-primary rounded-full transition-all duration-200"
              style={{ width: `${exportProgress}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground font-mono tabular-nums">
            {exportProgress}%
          </span>
        </div>
      ) : (
        <Button
          variant="glow"
          size="sm"
          onClick={exportVideo}
          disabled={!videoFile}
        >
          <Download className="w-3.5 h-3.5 mr-1.5" />
          导出视频
        </Button>
      )}
    </header>
  )
}
