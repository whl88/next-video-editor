"use client"

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
} from "react"

export interface Modification {
  id: string
  start: number
  end: number
  prompt: string
  status: "pending" | "generating" | "done"
  timestamp: number
}

interface EditorSnapshot {
  selectionStart: number | null
  selectionEnd: number | null
  prompt: string
  modifications: Modification[]
  currentTime: number
}

interface EditorState {
  videoFile: File | null
  videoUrl: string | null
  videoDuration: number
  currentTime: number
  isPlaying: boolean
  videoRef: React.RefObject<HTMLVideoElement | null>
  selectionStart: number | null
  selectionEnd: number | null
  hasSelection: boolean
  prompt: string
  isGenerating: boolean
  modifications: Modification[]
  isExporting: boolean
  exportProgress: number
  canUndo: boolean
  canRedo: boolean
  setVideoFile: (file: File) => void
  setCurrentTime: (time: number) => void
  setIsPlaying: (playing: boolean) => void
  play: () => void
  pause: () => void
  seek: (time: number) => void
  setSelection: (start: number | null, end: number | null) => void
  clearSelection: () => void
  setPrompt: (prompt: string) => void
  undo: () => void
  redo: () => void
  generate: () => void
  exportVideo: () => void
}

const EditorContext = createContext<EditorState | null>(null)

export function useEditor() {
  const ctx = useContext(EditorContext)
  if (!ctx) throw new Error("useEditor must be used within EditorProvider")
  return ctx
}

export function EditorProvider({ children }: { children: React.ReactNode }) {
  const [videoFile, setVideoFileState] = useState<File | null>(null)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoDuration, setVideoDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [selectionStart, setSelectionStart] = useState<number | null>(null)
  const [selectionEnd, setSelectionEnd] = useState<number | null>(null)
  const [prompt, setPromptState] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [modifications, setModifications] = useState<Modification[]>([])
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const historyPastRef = useRef<EditorSnapshot[]>([])
  const historyFutureRef = useRef<EditorSnapshot[]>([])
  const lastSelectionHistoryAtRef = useRef(0)
  const [historyVersion, setHistoryVersion] = useState(0)

  const hasSelection = selectionStart !== null && selectionEnd !== null

  const makeSnapshot = useCallback((): EditorSnapshot => {
    return {
      selectionStart,
      selectionEnd,
      prompt,
      modifications: modifications.map((m) => ({ ...m })),
      currentTime,
    }
  }, [selectionStart, selectionEnd, prompt, modifications, currentTime])

  const applySnapshot = useCallback((snapshot: EditorSnapshot) => {
    setSelectionStart(snapshot.selectionStart)
    setSelectionEnd(snapshot.selectionEnd)
    setPromptState(snapshot.prompt)
    setModifications(snapshot.modifications.map((m) => ({ ...m })))
    setCurrentTime(snapshot.currentTime)
    if (videoRef.current) {
      videoRef.current.currentTime = snapshot.currentTime
    }
  }, [])

  const pushHistory = useCallback(
    (snapshot?: EditorSnapshot) => {
      const snap = snapshot ?? makeSnapshot()
      historyPastRef.current.push(snap)
      if (historyPastRef.current.length > 200) {
        historyPastRef.current.shift()
      }
      historyFutureRef.current = []
      setHistoryVersion((v) => v + 1)
    },
    [makeSnapshot]
  )

  const clearHistory = useCallback(() => {
    historyPastRef.current = []
    historyFutureRef.current = []
    setHistoryVersion((v) => v + 1)
  }, [])

  const setVideoFile = useCallback(
    (file: File) => {
      if (videoUrl) URL.revokeObjectURL(videoUrl)
      const url = URL.createObjectURL(file)
      setVideoFileState(file)
      setVideoUrl(url)
      setSelectionStart(null)
      setSelectionEnd(null)
      setCurrentTime(0)
      setIsPlaying(false)
      setModifications([])
      setPromptState("")
      clearHistory()
    },
    [videoUrl, clearHistory]
  )

  const play = useCallback(() => {
    videoRef.current?.play()
    setIsPlaying(true)
  }, [])

  const pause = useCallback(() => {
    videoRef.current?.pause()
    setIsPlaying(false)
  }, [])

  const seek = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time
      setCurrentTime(time)
    }
  }, [])

  const setSelection = useCallback(
    (start: number | null, end: number | null) => {
      const now = Date.now()
      if (now - lastSelectionHistoryAtRef.current > 150) {
        pushHistory()
        lastSelectionHistoryAtRef.current = now
      }
      if (start !== null && end !== null && start > end) {
        setSelectionStart(end)
        setSelectionEnd(start)
      } else {
        setSelectionStart(start)
        setSelectionEnd(end)
      }
    },
    [pushHistory]
  )

  const clearSelection = useCallback(() => {
    pushHistory()
    setSelectionStart(null)
    setSelectionEnd(null)
  }, [pushHistory])

  const setPrompt = useCallback(
    (value: string) => {
      // 输入时不逐字进历史，减少撤销噪音
      setPromptState(value)
    },
    []
  )

  const undo = useCallback(() => {
    const prev = historyPastRef.current.pop()
    if (!prev) return
    historyFutureRef.current.push(makeSnapshot())
    applySnapshot(prev)
    setHistoryVersion((v) => v + 1)
  }, [applySnapshot, makeSnapshot])

  const redo = useCallback(() => {
    const next = historyFutureRef.current.pop()
    if (!next) return
    historyPastRef.current.push(makeSnapshot())
    applySnapshot(next)
    setHistoryVersion((v) => v + 1)
  }, [applySnapshot, makeSnapshot])

  const generate = useCallback(() => {
    if (!hasSelection || !prompt.trim()) return
    pushHistory()

    const newMod: Modification = {
      id: Date.now().toString(),
      start: selectionStart!,
      end: selectionEnd!,
      prompt: prompt.trim(),
      status: "generating",
      timestamp: Date.now(),
    }

    setModifications((prev) => [...prev, newMod])
    setIsGenerating(true)

    // Simulate AI generation
    setTimeout(() => {
      setModifications((prev) =>
        prev.map((m) =>
          m.id === newMod.id ? { ...m, status: "done" as const } : m
        )
      )
      setIsGenerating(false)
      setPromptState("")
    }, 3000)
  }, [hasSelection, prompt, selectionStart, selectionEnd, pushHistory])

  const exportVideo = useCallback(() => {
    setIsExporting(true)
    setExportProgress(0)

    // Simulate export progress
    const interval = setInterval(() => {
      setExportProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval)
          setTimeout(() => {
            setIsExporting(false)
            setExportProgress(0)
          }, 500)
          return 100
        }
        return prev + 2
      })
    }, 100)
  }, [])

  // Attach video event listeners
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const onMeta = () => setVideoDuration(video.duration)
    const onTime = () => {
      if (!video.paused) setCurrentTime(video.currentTime)
    }
    const onEnd = () => setIsPlaying(false)

    video.addEventListener("loadedmetadata", onMeta)
    video.addEventListener("timeupdate", onTime)
    video.addEventListener("ended", onEnd)

    return () => {
      video.removeEventListener("loadedmetadata", onMeta)
      video.removeEventListener("timeupdate", onTime)
      video.removeEventListener("ended", onEnd)
    }
  }, [videoUrl])

  // keep react aware of ref-backed history changes
  void historyVersion
  const canUndo = historyPastRef.current.length > 0
  const canRedo = historyFutureRef.current.length > 0

  return (
    <EditorContext.Provider
      value={{
        videoFile,
        videoUrl,
        videoDuration,
        currentTime,
        isPlaying,
        videoRef,
        selectionStart,
        selectionEnd,
        hasSelection,
        prompt,
        isGenerating,
        modifications,
        isExporting,
        exportProgress,
        canUndo,
        canRedo,
        setVideoFile,
        setCurrentTime,
        setIsPlaying,
        play,
        pause,
        seek,
        setSelection,
        clearSelection,
        setPrompt,
        undo,
        redo,
        generate,
        exportVideo,
      }}
    >
      {children}
    </EditorContext.Provider>
  )
}
