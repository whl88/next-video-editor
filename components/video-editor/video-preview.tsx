"use client"

import { useEditor } from "./editor-context"
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCallback, useEffect, useState } from "react"

function formatTimecode(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  const f = Math.floor((seconds % 1) * 30)
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}:${f.toString().padStart(2, "0")}`
}

export function VideoPreview() {
  const {
    videoUrl,
    videoRef,
    currentTime,
    videoDuration,
    isPlaying,
    play,
    pause,
    seek,
    setVideoFile,
  } = useEditor()
  const [isMuted, setIsMuted] = useState(false)

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.currentTarget.classList.remove("border-primary")
      const file = e.dataTransfer.files[0]
      if (file && file.type.startsWith("video/")) {
        setVideoFile(file)
      }
    },
    [setVideoFile]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.currentTarget.classList.add("border-primary")
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.currentTarget.classList.remove("border-primary")
  }, [])

  const togglePlay = () => {
    if (isPlaying) pause()
    else play()
  }

  const skipBack = () => seek(Math.max(0, currentTime - 5))
  const skipForward = () => seek(Math.min(videoDuration, currentTime + 5))

  const toggleMute = () => {
    const nextMuted = !isMuted
    setIsMuted(nextMuted)
    if (videoRef.current) {
      videoRef.current.muted = nextMuted
    }
  }

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted
    }
  }, [videoRef, isMuted, videoUrl])

  return (
    <section className="flex-1 flex flex-col bg-card rounded-lg overflow-hidden border min-h-0">
      {/* Video Area */}
      <div
        className="flex-1 relative bg-background min-h-0 overflow-hidden border-2 border-transparent transition-colors"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        {videoUrl ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <video
              ref={videoRef}
              src={videoUrl}
              className="max-w-full max-h-full object-contain"
              onClick={togglePlay}
              playsInline
            />
            {!isPlaying && (
              <button
                onClick={togglePlay}
                className="absolute inset-0 flex items-center justify-center bg-background/20 opacity-0 hover:opacity-100 transition-opacity cursor-pointer"
              >
                <div className="w-14 h-14 rounded-full bg-primary/90 flex items-center justify-center backdrop-blur-sm">
                  <Play className="w-6 h-6 text-primary-foreground ml-0.5" />
                </div>
              </button>
            )}
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4 text-muted-foreground select-none">
              <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-muted flex items-center justify-center">
                <Upload className="w-8 h-8" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-foreground/80">
                  拖放视频文件到此处
                </p>
                <p className="text-xs mt-1.5 text-muted-foreground">
                  支持 MP4, WebM, MOV 等格式
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Transport Controls */}
      <div className="h-10 bg-card border-t flex items-center px-3 gap-2 shrink-0">
        <div className="flex items-center gap-0.5">
          <Button
            variant="toolbar"
            size="icon"
            className="w-7 h-7"
            onClick={skipBack}
            disabled={!videoUrl}
          >
            <SkipBack className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="toolbar"
            size="icon"
            className="w-8 h-8"
            onClick={togglePlay}
            disabled={!videoUrl}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" />
            )}
          </Button>
          <Button
            variant="toolbar"
            size="icon"
            className="w-7 h-7"
            onClick={skipForward}
            disabled={!videoUrl}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="text-xs font-mono text-muted-foreground tabular-nums select-none">
          <span className="text-foreground">{formatTimecode(currentTime)}</span>
          <span className="mx-1.5 text-border">/</span>
          <span>{formatTimecode(videoDuration)}</span>
        </div>

        <div className="flex-1" />

        <Button
          variant="toolbar"
          size="icon"
          className="w-7 h-7"
          onClick={toggleMute}
          disabled={!videoUrl}
        >
          {isMuted ? (
            <VolumeX className="w-3.5 h-3.5" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" />
          )}
        </Button>
      </div>
    </section>
  )
}
