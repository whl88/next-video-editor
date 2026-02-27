import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "NextCut - 下一代AI视频编辑器",
  description:
    "基于AI的下一代视频编辑器，在时间轴上选择区间，用文字描述生成和修改视频内容，支持文生视频智能编辑与导出",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body className={inter.className}>{children}</body>
    </html>
  )
}
