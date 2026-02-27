"use client"

import { useEditor } from "./editor-context"
import { useRef, useState, useCallback, useEffect } from "react"
import { ZoomIn, ZoomOut, Scissors } from "lucide-react"
import { Button } from "@/components/ui/button"

type ThumbnailSegment = {
  start: number
  end: number
  url: string
}

function formatTimeShort(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, "0")}`
}

type DragMode =
  | "none"
  | "playhead"
  | "selection-start"
  | "selection-end"
  | "creating"
  | "selection-move"

export function Timeline() {
  const {
    videoFile,
    videoUrl,
    videoDuration,
    currentTime,
    selectionStart,
    selectionEnd,
    hasSelection,
    modifications,
    seek,
    setSelection,
    clearSelection,
  } = useEditor()

  const containerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const audioCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const [dragMode, setDragMode] = useState<DragMode>("none")
  const [zoom, setZoom] = useState(1)
  const [zoomHint, setZoomHint] = useState<"min" | "max" | null>(null)
  const [isTimelineUpdating, setIsTimelineUpdating] = useState(false)
  const [isZoomLoading, setIsZoomLoading] = useState(false)
  const [timelineProgress, setTimelineProgress] = useState(0)
  const [hoverTime, setHoverTime] = useState<number | null>(null)
  const [thumbnails, setThumbnails] = useState<ThumbnailSegment[]>([])
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null)
  const dragStartPos = useRef(0)
  const selectionMoveOffset = useRef(0)
  const selectionMoveLength = useRef(0)

  // Calculate track width based on container width and zoom
  const getTrackWidth = useCallback(() => {
    if (!containerRef.current || videoDuration <= 0) return 0
    const containerWidth = containerRef.current.clientWidth
    return Math.max(containerWidth * zoom, containerWidth)
  }, [zoom, videoDuration])

  const timeToPercent = useCallback(
    (time: number) => {
      if (videoDuration <= 0) return 0
      return (time / videoDuration) * 100
    },
    [videoDuration]
  )

  // 生成音频波纹（基于原始视频文件解码音频）
  useEffect(() => {
    if (!videoFile) {
      setAudioBuffer(null)
      return
    }

    let cancelled = false

    const generateWaveform = async () => {
      try {
        if (typeof window === "undefined") return
        const AudioCtx =
          (window as any).AudioContext || (window as any).webkitAudioContext
        if (!AudioCtx) return

        const audioCtx = new AudioCtx()
        const arrayBuffer = await videoFile.arrayBuffer()
        if (cancelled) {
          audioCtx.close()
          return
        }

        const decoded: AudioBuffer = await audioCtx.decodeAudioData(
          arrayBuffer
        )
        if (cancelled) {
          audioCtx.close()
          return
        }

        if (!cancelled) {
          setAudioBuffer(decoded)
        }

        audioCtx.close()
      } catch {
        // 解码失败时保持占位样式
      }
    }

    generateWaveform()

    return () => {
      cancelled = true
    }
  }, [videoFile])

  // 根据缩放重新渲染音频波形到 canvas
  useEffect(() => {
    if (!audioBuffer || !audioCanvasRef.current) return

    const canvas = audioCanvasRef.current
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const baseWidth = 800
    const height = 60
    const width = baseWidth * zoom

    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = "100%"
    canvas.style.height = "100%"

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)

    const channelData = audioBuffer.getChannelData(0)
    const samples = Math.max(400, Math.floor(width)) // 缩放越大，采样点越多
    const blockSize = Math.max(
      1,
      Math.floor(channelData.length / samples)
    )

    // 背景
    ctx.fillStyle = "rgba(148, 163, 184, 0.12)" // slate-400/12
    ctx.fillRect(0, 0, width, height)

    const middle = height / 2
    ctx.strokeStyle = "rgba(148, 163, 184, 0.55)" // slate-400/55
    ctx.lineWidth = 1

    for (let i = 0; i < samples; i++) {
      const start = i * blockSize
      let min = 1.0
      let max = -1.0

      for (let j = 0; j < blockSize && start + j < channelData.length; j++) {
        const v = channelData[start + j]
        if (v < min) min = v
        if (v > max) max = v
      }

      const x = (i / samples) * width
      const y1 = middle + min * middle
      const y2 = middle + max * middle

      ctx.beginPath()
      ctx.moveTo(x, y1)
      ctx.lineTo(x, y2)
      ctx.stroke()
    }
  }, [audioBuffer, zoom])

  // 鼠标滚轮缩放时间轴
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (!videoUrl || videoDuration <= 0) return

      // 按住 Shift 时，用于滚动时间轴，不做缩放
      if (e.shiftKey) return

      e.preventDefault()

      const factor = e.deltaY > 0 ? 1 / 1.2 : 1.2
      setZoom((prev) => {
        const next = Math.min(8, Math.max(1, prev * factor))
        if (next === prev) {
          // 已经到达边界，给一个轻量提示
          if (prev <= 1) setZoomHint("min")
          if (prev >= 8) setZoomHint("max")
        } else {
          // 有效缩放时标记时间轴需要更新，并显示加载指示
          setIsTimelineUpdating(true)
          setIsZoomLoading(true)
        }
        return next
      })
    },
    [videoUrl, videoDuration]
  )

  // Generate thumbnail strip for the video track（采样间隔随缩放变化）
  useEffect(() => {
    if (!videoUrl || videoDuration <= 0) {
      setThumbnails([])
      setIsTimelineUpdating(false)
      setTimelineProgress(0)
      return
    }

    let cancelled = false

    const video = document.createElement("video")
    video.src = videoUrl
    video.crossOrigin = "anonymous"
    video.muted = true
    video.playsInline = true

    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const generateThumbnails = async () => {
      setIsTimelineUpdating(true)
      setTimelineProgress(0)

      // 等待可以渲染第一帧
      await new Promise<void>((resolve) => {
        const onLoaded = () => {
          resolve()
        }
        if (video.readyState >= 2) {
          resolve()
        } else {
          video.addEventListener("loadeddata", onLoaded, { once: true })
        }
      })

      if (cancelled) {
        setIsTimelineUpdating(false)
        setTimelineProgress(0)
        return
      }

      // 使用视频原始宽高比生成缩略图，避免变形
      const videoAspect =
        video.videoWidth && video.videoHeight
          ? video.videoWidth / video.videoHeight
          : 16 / 9
      // 缩略图高度与视频轨道高度一致，减小单帧字节大小
      const videoTrackHeightPx = 56 // 对应 h-14，大约 56px
      const targetHeight = videoTrackHeightPx
      const targetWidth = Math.max(32, Math.round(targetHeight * videoAspect))
      canvas.width = targetWidth
      canvas.height = targetHeight

      // 估算为了用「等尺寸帧」铺满当前时间轴宽度至少需要多少帧
      // 每帧高度撑满轨道高度，宽度按视频宽高比动态计算
      const trackPixelWidth = getTrackWidth()
      const approxFrameWidthPx = Math.max(
        32,
        videoAspect * videoTrackHeightPx
      ) // 给一个下限，避免竖屏视频过窄
      const minCountForFill =
        trackPixelWidth > 0 && approxFrameWidthPx > 0
          ? Math.ceil(trackPixelWidth / approxFrameWidthPx) + 2 // 稍微多生成一点，防止边缘露白
          : 8

      const segmentCount = Math.min(
        400,
        Math.max(5, minCountForFill)
      )
      const segmentDuration = videoDuration / segmentCount

      // 当前视口中心时间，用于决定加载优先级（优先加载当前视口附近的帧）
      let centerTime = videoDuration / 2
      if (containerRef.current) {
        const el = containerRef.current
        const visibleWidth = el.clientWidth
        const scrollWidth = el.scrollWidth || visibleWidth
        const scrollLeft = el.scrollLeft
        const centerRatio =
          scrollWidth > 0 ? (scrollLeft + visibleWidth / 2) / scrollWidth : 0.5
        centerTime = Math.min(
          videoDuration,
          Math.max(0, centerRatio * videoDuration)
        )
      }

      // 生成按「离中心时间的距离」排序后的片段索引
      const orderedIndices = Array.from(
        { length: segmentCount },
        (_, i) => i
      ).sort((a, b) => {
        const aCenter =
          (segmentDuration * a + Math.min(videoDuration, segmentDuration * (a + 1))) /
          2
        const bCenter =
          (segmentDuration * b + Math.min(videoDuration, segmentDuration * (b + 1))) /
          2
        return Math.abs(aCenter - centerTime) - Math.abs(bCenter - centerTime)
      })

      // 清空旧缩略图，准备按优先级增量填充
      setThumbnails([])
      const segments: ThumbnailSegment[] = []
      let processed = 0

      for (const idx of orderedIndices) {
        if (cancelled) break
        const start = segmentDuration * idx
        const end =
          idx === segmentCount - 1 ? videoDuration : segmentDuration * (idx + 1)
        const captureTime = Math.min(
          videoDuration,
          Math.max(0, start + (end - start) / 2)
        )

        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            if (cancelled) {
              resolve()
              return
            }
            try {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
              const url = canvas.toDataURL("image/jpeg", 0.7)
              segments.push({ start, end, url })
              processed += 1
              if (!cancelled) {
                const progress = (processed / segmentCount) * 100
                setTimelineProgress(progress)
                // 增量更新：生成一张就渲染一张（按时间位置绝对定位，不受数组顺序影响）
                setThumbnails([...segments])
              }
            } catch {
              // 忽略单帧失败
            }
            resolve()
          }

          video.addEventListener("seeked", onSeeked, { once: true })
          video.currentTime = captureTime
        })
      }

      if (!cancelled) {
        setThumbnails(segments)
        setTimelineProgress(100)
        setIsTimelineUpdating(false)
      }
    }

    generateThumbnails()

    return () => {
      cancelled = true
      video.pause()
      setIsTimelineUpdating(false)
      setTimelineProgress(0)
    }
  }, [videoUrl, videoDuration, zoom, getTrackWidth])

  const getMouseTime = useCallback(
    (e: MouseEvent | React.MouseEvent) => {
      if (!trackRef.current || videoDuration <= 0) return 0
      const rect = trackRef.current.getBoundingClientRect()
      const x = e.clientX - rect.left
      const width = rect.width
      const ratio = Math.max(0, Math.min(1, x / width))
      return ratio * videoDuration
    },
    [videoDuration]
  )

  // Handle mouse interactions on the track
  const handleTrackMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!videoUrl || videoDuration <= 0) return
      e.preventDefault()

      const time = getMouseTime(e)
      const rect = trackRef.current!.getBoundingClientRect()
      const mouseX = e.clientX - rect.left
      const handleThreshold = 10

      // Check if clicking on existing selection handles
      if (hasSelection && selectionStart !== null && selectionEnd !== null) {
        const startPx =
          (selectionStart / videoDuration) * rect.width
        const endPx =
          (selectionEnd / videoDuration) * rect.width

        if (Math.abs(mouseX - startPx) < handleThreshold) {
          setDragMode("selection-start")
          return
        }
        if (Math.abs(mouseX - endPx) < handleThreshold) {
          setDragMode("selection-end")
          return
        }

        // Click inside selection body -> move the whole selection
        if (mouseX > startPx + handleThreshold && mouseX < endPx - handleThreshold) {
          selectionMoveOffset.current = time - selectionStart
          selectionMoveLength.current = selectionEnd - selectionStart
          setDragMode("selection-move")
          return
        }
      }

      // Start creating new selection
      setDragMode("creating")
      dragStartPos.current = time
      setSelection(time, time)
    },
    [
      videoUrl,
      videoDuration,
      getMouseTime,
      hasSelection,
      selectionStart,
      selectionEnd,
      setSelection,
    ]
  )

  // Double-click on selection area to quickly clear it
  const handleTrackDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (
        !hasSelection ||
        selectionStart === null ||
        selectionEnd === null ||
        !videoUrl ||
        videoDuration <= 0
      ) {
        return
      }

      const time = getMouseTime(e)
      if (time >= selectionStart && time <= selectionEnd) {
        e.preventDefault()
        clearSelection()
        setDragMode("none")
      }
    },
    [
      hasSelection,
      selectionStart,
      selectionEnd,
      videoUrl,
      videoDuration,
      getMouseTime,
      clearSelection,
    ]
  )

  // Handle clicks on the ruler to seek
  const handleRulerMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!videoUrl || videoDuration <= 0) return
      e.preventDefault()
      const time = getMouseTime(e)
      seek(time)
      setDragMode("playhead")
    },
    [videoUrl, videoDuration, getMouseTime, seek]
  )

  // Global mousemove/mouseup for drag operations
  useEffect(() => {
    if (dragMode === "none") return

    const handleMouseMove = (e: MouseEvent) => {
      const time = getMouseTime(e)

      switch (dragMode) {
        case "playhead":
          seek(time)
          break
        case "creating":
          setSelection(
            Math.min(dragStartPos.current, time),
            Math.max(dragStartPos.current, time)
          )
          break
        case "selection-start":
          if (selectionEnd !== null) {
            setSelection(Math.min(time, selectionEnd), selectionEnd)
          }
          break
        case "selection-end":
          if (selectionStart !== null) {
            setSelection(selectionStart, Math.max(time, selectionStart))
          }
          break
        case "selection-move":
          if (selectionStart !== null && selectionEnd !== null && videoDuration > 0) {
            const length =
              selectionMoveLength.current || Math.max(selectionEnd - selectionStart, 0)
            const offset = selectionMoveOffset.current
            let newStart = time - offset
            // Clamp so selection不会超出 0 ~ videoDuration
            const maxStart = Math.max(0, videoDuration - length)
            newStart = Math.max(0, Math.min(maxStart, newStart))
            const newEnd = newStart + length
            setSelection(newStart, newEnd)
          }
          break
      }
    }

    const handleMouseUp = () => {
      if (
        dragMode === "creating" &&
        selectionStart !== null &&
        selectionEnd !== null
      ) {
        if (Math.abs(selectionEnd - selectionStart) < 0.15) {
          clearSelection()
          seek(selectionStart)
        }
      }
      setDragMode("none")
    }

    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
    return () => {
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
    }
  }, [
    dragMode,
    getMouseTime,
    seek,
    setSelection,
    clearSelection,
    selectionStart,
    selectionEnd,
    videoDuration,
  ])

  // Track hover
  const handleTrackMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (dragMode !== "none") return
      setHoverTime(getMouseTime(e))
    },
    [dragMode, getMouseTime]
  )

  const handleTrackMouseLeave = useCallback(() => {
    setHoverTime(null)
  }, [])

  // Generate ruler marks：在「不重叠」前提下尽量细
  const rulerMarks: number[] = []
  if (videoDuration > 0) {
    const containerWidth = containerRef.current?.clientWidth ?? 0
    const trackWidth =
      containerWidth > 0
        ? Math.max(containerWidth * zoom, containerWidth)
        : 0

    // 估算每秒对应的像素数
    const pxPerSecond =
      trackWidth > 0 && videoDuration > 0
        ? trackWidth / videoDuration
        : 0

    // 希望相邻刻度文本至少有这么多像素间距
    const minLabelSpacingPx = 52

    const candidates = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600] // 秒
    let interval = 1

    if (pxPerSecond > 0) {
      // 从小到大找出「刚好不会重叠」的最小间隔
      const found = candidates.find(
        (v) => v * pxPerSecond >= minLabelSpacingPx
      )
      interval = found ?? candidates[candidates.length - 1]
    } else {
      interval = 1
    }

    for (let t = 0; t <= videoDuration; t += interval) {
      rulerMarks.push(t)
    }
  }

  const zoomIn = () =>
    setZoom((prev) => {
      const next = Math.min(prev * 1.5, 8)
      if (next === prev && prev >= 8) {
        setZoomHint("max")
      } else if (next !== prev) {
        setIsTimelineUpdating(true)
        setIsZoomLoading(true)
      }
      return next
    })

  const zoomOut = () =>
    setZoom((prev) => {
      const next = Math.max(prev / 1.5, 1)
      if (next === prev && prev <= 1) {
        setZoomHint("min")
      } else if (next !== prev) {
        setIsTimelineUpdating(true)
        setIsZoomLoading(true)
      }
      return next
    })

  // 缩放提示自动消失
  useEffect(() => {
    if (!zoomHint) return
    const id = window.setTimeout(() => setZoomHint(null), 1200)
    return () => window.clearTimeout(id)
  }, [zoomHint])

  // 缩放加载指示至少显示一小段时间，避免一闪而过肉眼看不见
  useEffect(() => {
    if (!isZoomLoading) return
    const id = window.setTimeout(() => setIsZoomLoading(false), 300)
    return () => window.clearTimeout(id)
  }, [isZoomLoading])

  const playheadPercent = timeToPercent(currentTime)

  return (
    <section className="h-[220px] bg-card border-t flex flex-col shrink-0 relative">
      {/* Timeline header */}
      <div className="h-8 flex items-center px-3 border-b gap-2 shrink-0">
        <Scissors className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground">
          时间轴
        </span>

        {hasSelection && selectionStart !== null && selectionEnd !== null && (
          <span className="text-xs text-primary ml-2 font-mono">
            {formatTimeShort(selectionStart)} - {formatTimeShort(selectionEnd)}
            <span className="text-muted-foreground ml-1.5 font-sans">
              ({(selectionEnd - selectionStart).toFixed(1)}s)
            </span>
          </span>
        )}

        <div className="flex-1" />

        {hasSelection && (
          <Button
            variant="toolbar"
            size="sm"
            className="h-6 text-xs"
            onClick={clearSelection}
          >
            清除选区
          </Button>
        )}

        <div className="h-4 w-px bg-border" />

        <Button
          variant="toolbar"
          size="icon"
          className="w-6 h-6"
          onClick={zoomOut}
          disabled={!videoUrl || zoom <= 1}
        >
          <ZoomOut className="w-3 h-3" />
        </Button>
        <Button
          variant="toolbar"
          size="icon"
          className="w-6 h-6"
          onClick={zoomIn}
          disabled={!videoUrl}
        >
          <ZoomIn className="w-3 h-3" />
        </Button>
      </div>

      {/* Timeline content */}
      <div
        ref={containerRef}
        className="flex-1 overflow-x-auto overflow-y-hidden scrollbar-thin relative min-h-0"
        onWheel={handleWheel}
      >
        {videoUrl && videoDuration > 0 ? (
          <div
            style={{
              width: `${Math.max(zoom * 100, 100)}%`,
              minWidth: "100%",
            }}
            className="h-full relative"
          >
            {/* Ruler */}
            <div
              className="h-6 bg-secondary/40 border-b relative cursor-pointer shrink-0 select-none"
              onMouseDown={handleRulerMouseDown}
            >
              {rulerMarks.map((t) => (
                <div
                  key={t}
                  className="absolute top-0 h-full flex flex-col items-start"
                  style={{ left: `${timeToPercent(t)}%` }}
                >
                  <span className="text-[10px] text-muted-foreground pl-1 leading-none mt-1">
                    {formatTimeShort(t)}
                  </span>
                  <div className="w-px h-1.5 bg-muted/80 mt-auto" />
                </div>
              ))}

              {/* Playhead indicator on ruler */}
              <div
                className="absolute top-0 h-full z-20"
                style={{ left: `${playheadPercent}%` }}
              >
                <div
                  className="w-2.5 h-2.5 -ml-[5px] mt-0.5 bg-playhead rounded-sm"
                  style={{
                    clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  }}
                />
              </div>
            </div>

            {/* Track area */}
            <div
              ref={trackRef}
              className="relative cursor-crosshair"
              style={{ height: "calc(100% - 24px)" }}
              onMouseDown={handleTrackMouseDown}
              onMouseMove={handleTrackMouseMove}
              onMouseLeave={handleTrackMouseLeave}
              onDoubleClick={handleTrackDoubleClick}
            >
              {/* Video track */}
              <div className="absolute top-3 left-2 right-2 h-14">
                <div className="h-full rounded-md track-gradient border border-muted/30 relative overflow-hidden">
                  {/* Track label */}
                  <div className="absolute top-1.5 left-2.5 text-[10px] font-medium text-foreground/60 select-none pointer-events-none">
                    V1 - 视频轨道
                  </div>

                  {/* Video thumbnails：按时间区间绝对定位，保证视口优先加载在时间轴上的对应位置 */}
                  {thumbnails.length > 0 && (
                    <div className="absolute inset-0">
                      {thumbnails
                        .slice()
                        .sort((a, b) => a.start - b.start)
                        .map((thumb, index) => {
                          const leftPercent = timeToPercent(thumb.start)
                          const widthPercent =
                            timeToPercent(thumb.end) - timeToPercent(thumb.start)

                          return (
                            <div
                              key={`${thumb.start}-${thumb.end}-${index}`}
                              className="absolute inset-y-0 overflow-hidden"
                              style={{
                                left: `${leftPercent}%`,
                                width: `${widthPercent}%`,
                              }}
                            >
                              <img
                                src={thumb.url}
                                alt=""
                                className="w-full h-full object-cover"
                                draggable={false}
                              />
                            </div>
                          )
                        })}
                    </div>
                  )}

                  {/* Modification markers */}
                  {modifications.map((mod) => (
                    <div
                      key={mod.id}
                      className={`absolute top-0 h-full pointer-events-none ${
                        mod.status === "generating"
                          ? "animate-shimmer-bg"
                          : "bg-primary/20 border-x border-primary/40"
                      }`}
                      style={{
                        left: `${timeToPercent(mod.start)}%`,
                        width: `${timeToPercent(mod.end) - timeToPercent(mod.start)}%`,
                      }}
                    >
                      {mod.status === "done" && (
                        <div className="absolute bottom-1.5 left-2 text-[9px] text-primary font-medium pointer-events-none">
                          AI
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Audio track placeholder */}
              <div className="absolute top-[76px] left-2 right-2 h-10">
                <div className="h-full rounded-md bg-accent/10 border border-accent/10 relative overflow-hidden">
                  <div className="absolute top-1.5 left-2.5 text-[10px] font-medium text-foreground/40 select-none pointer-events-none">
                    A1 - 音频轨道
                  </div>
                  <canvas
                    ref={audioCanvasRef}
                    className="absolute inset-0 w-full h-full opacity-80"
                  />
                </div>
              </div>

              {/* Selection overlay */}
              {hasSelection &&
                selectionStart !== null &&
                selectionEnd !== null && (
                  <div
                    className={`absolute top-0 h-full selection-highlight z-10 ${
                      dragMode === "selection-move" ? "cursor-grabbing" : "cursor-grab"
                    }`}
                    style={{
                      left: `${timeToPercent(selectionStart)}%`,
                      width: `${timeToPercent(selectionEnd) - timeToPercent(selectionStart)}%`,
                    }}
                  >
                    {/* Left handle */}
                    <div className="absolute -left-1 top-0 h-full w-2.5 cursor-col-resize group z-20">
                      <div className="absolute left-0.5 top-1/2 -translate-y-1/2 w-1 h-8 rounded-full bg-selection group-hover:shadow-[0_0_8px_hsl(var(--selection)/0.5)] transition-shadow" />
                    </div>
                    {/* Right handle */}
                    <div className="absolute -right-1 top-0 h-full w-2.5 cursor-col-resize group z-20">
                      <div className="absolute right-0.5 top-1/2 -translate-y-1/2 w-1 h-8 rounded-full bg-selection group-hover:shadow-[0_0_8px_hsl(var(--selection)/0.5)] transition-shadow" />
                    </div>
                  </div>
                )}

              {/* Hover time indicator */}
              {hoverTime !== null && dragMode === "none" && (
                <div
                  className="absolute top-0 h-full w-px bg-foreground/15 pointer-events-none"
                  style={{ left: `${timeToPercent(hoverTime)}%` }}
                >
                  <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] text-muted-foreground bg-popover px-1.5 py-0.5 rounded font-mono whitespace-nowrap">
                    {formatTimeShort(hoverTime)}
                  </div>
                </div>
              )}

              {/* Playhead */}
              <div
                className="absolute top-0 h-full z-30 pointer-events-none"
                style={{ left: `${playheadPercent}%` }}
              >
                <div className="w-px h-full bg-playhead" />
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full flex items-center justify-center text-muted-foreground text-sm select-none">
            导入视频以开始编辑
          </div>
        )}
      </div>

      {/* Timeline updating spinner（相对整个时间轴区域居中，不随横向滚动） */}
      {(isTimelineUpdating || isZoomLoading) && (
        <div className="pointer-events-none absolute inset-x-0 top-8 bottom-0 flex items-center justify-center z-40">
          <div className="px-3 py-1.5 rounded-full bg-background/90 border shadow-sm flex flex-col items-center gap-1 min-w-[180px]">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 border-2 border-muted border-t-foreground rounded-full animate-spin" />
              <span className="text-[11px] text-muted-foreground">
                时间轴预览更新中...
              </span>
            </div>
            <div className="w-full h-1 rounded-full bg-muted/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-foreground/70 transition-[width] duration-150 ease-out"
                style={{ width: `${Math.max(5, Math.min(100, timelineProgress || 0))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Zoom hint overlay */}
      {zoomHint && (
        <div className="pointer-events-none absolute right-3 top-1.5 z-30">
          <div className="px-2 py-0.5 rounded bg-popover text-[11px] text-destructive shadow-sm border">
            {zoomHint === "max" ? "已达到最大缩放" : "已达到最小缩放"}
          </div>
        </div>
      )}
    </section>
  )
}
