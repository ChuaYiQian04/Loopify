import { useEffect, useRef } from 'react'

// React adaptation of the skill's word-highlight moment. Keep text readable without motion.
export function WordHighlight({ text }: { text: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    function update() {
      frame = 0
      if (!node) return
      const { top, height } = node.getBoundingClientRect()
      const progress = (innerHeight * 0.85 - top) / (innerHeight * 0.4 + height)
      const complete =
        motion.matches || innerHeight + scrollY >= document.documentElement.scrollHeight - 2
      const count = complete ? node.children.length : Math.round(progress * node.children.length)
      Array.from(node.children).forEach((word, index) =>
        word.classList.toggle('pending', index >= count),
      )
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    motion.addEventListener('change', schedule)
    window.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    update()
    return () => {
      cancelAnimationFrame(frame)
      motion.removeEventListener('change', schedule)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [text])
  return (
    <h2 ref={ref} className="word-highlight">
      {text.split(' ').map((word, i) => (
        <span key={i}>{word} </span>
      ))}
    </h2>
  )
}
