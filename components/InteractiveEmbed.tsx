'use client'

import { useEffect, useRef, useState } from 'react'

interface Props {
  src: string
  title: string
  /** Design viewport of the embedded page, in CSS pixels. */
  width?: number
  height?: number
}

/**
 * Renders a full-size page (designed for a desktop viewport) in an iframe and scales it down to the
 * width of its container (the article text), so the page keeps its original layout.
 */
export default function InteractiveEmbed({ src, title, width = 1200, height = 900 }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState<number | null>(null)

  useEffect(() => {
    const parent = ref.current?.parentElement
    if (!parent) return
    const update = () => setScale(Math.min(1, parent.clientWidth / width))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(parent)
    return () => observer.disconnect()
  }, [width])

  const s = scale ?? 0.7

  return (
    <div
      ref={ref}
      style={{
        position: 'relative',
        width: width * s,
        height: height * s,
        overflow: 'hidden',
        visibility: scale === null ? 'hidden' : 'visible',
        border: '1px solid rgba(128, 128, 128, 0.25)',
        borderRadius: '8px',
      }}
    >
      <iframe
        src={src}
        title={title}
        loading="lazy"
        width={width}
        height={height}
        style={{
          display: 'block',
          width,
          height,
          border: 0,
          transform: `scale(${s})`,
          transformOrigin: '0 0',
        }}
      />
    </div>
  )
}
