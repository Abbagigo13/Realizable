import { useEffect, useRef, useState } from 'react'

/** True while the element is on screen. Used to show a compact summary once the full one scrolls away. */
export function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(true)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: '-72px 0px 0px 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return [ref, inView] as const
}
