"use client"

import { EditorProvider } from "@/components/video-editor/editor-context"
import { Toolbar } from "@/components/video-editor/toolbar"
import { VideoPreview } from "@/components/video-editor/video-preview"
import { Timeline } from "@/components/video-editor/timeline"
import { AIPanel } from "@/components/video-editor/ai-panel"

export default function Home() {
  return (
    <EditorProvider>
      <div className="h-screen flex flex-col overflow-hidden">
        <Toolbar />
        <div className="flex-1 flex min-h-0">
          <div className="flex-1 flex flex-col min-h-0 min-w-0">
            <div className="flex-1 flex flex-col p-2 pb-1 min-h-0">
              <VideoPreview />
            </div>
            <Timeline />
          </div>
          <AIPanel />
        </div>
      </div>
    </EditorProvider>
  )
}
