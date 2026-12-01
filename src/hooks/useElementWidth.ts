import { useEffect, useRef, useState } from 'react'

/** Track an element's width so SVG charts can draw at real pixel size and keep text readable on phones. */
export function useElementWidth<T extends HTMLElement>(fallback = 640) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    setWidth(Math.round(node.getBoundingClientRect().width) || fallback)
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width) || fallback))
    observer.observe(node)
    return () => observer.disconnect()
  }, [fallback])

  return { ref, width }
}
