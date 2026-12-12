"use client"

import { useEffect, useRef, useState } from "react"
import { TocItem } from "@/lib/toc"

// How far below the viewport's top a heading has to have scrolled past to
// count as the section being read: just past where a jump to it lands
// (headings' scroll-mt-6, 24px). Any larger and a heading followed closely
// by a subheading would hand the highlight to the subheading the moment
// it's clicked.
const ACTIVE_OFFSET = 40

// Toc lists the note's headings, highlights the section currently being
// read, and scrolls to a heading when its entry is clicked.
//
// "Currently being read" is the last heading above ACTIVE_OFFSET, read
// from the headings' positions on scroll rather than with an
// IntersectionObserver: a long section can have no heading on screen at
// all, and it should still stay highlighted.
export function Toc({ items, className }: { items: TocItem[]; className?: string }) {
  const [active, setActive] = useState<string | null>(null)
  const listRef = useRef<HTMLUListElement>(null)

  // A long table of contents scrolls inside its sticky box; keep the
  // highlighted entry within that box as the reader moves through the
  // note. Adjusts the box's own scrollTop rather than calling
  // scrollIntoView, which could also scroll the page and cut short a
  // smooth scroll the reader started by clicking an entry.
  useEffect(() => {
    const list = listRef.current
    const box = list?.closest<HTMLElement>("[data-toc-scroll]")
    const link = active ? list?.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(active)}"]`) : null
    if (!box || !link) return
    const boxRect = box.getBoundingClientRect()
    const linkRect = link.getBoundingClientRect()
    const margin = 32
    if (linkRect.top < boxRect.top + margin) {
      box.scrollTop -= boxRect.top + margin - linkRect.top
    } else if (linkRect.bottom > boxRect.bottom - margin) {
      box.scrollTop += linkRect.bottom - (boxRect.bottom - margin)
    }
  }, [active])

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      let current: string | null = items[0]?.id ?? null
      // Scrolled to the very bottom: the last sections may be too short to
      // ever reach the offset, so the last one wins.
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      if (atBottom) {
        current = items[items.length - 1]?.id ?? null
      } else {
        for (const item of items) {
          const el = document.getElementById(item.id)
          if (el && el.getBoundingClientRect().top <= ACTIVE_OFFSET) current = item.id
        }
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [items])

  function go(e: React.MouseEvent, id: string) {
    const el = document.getElementById(id)
    if (!el) return
    e.preventDefault()
    el.scrollIntoView({ behavior: "smooth" })
    // replaceState, not a navigation: the URL names the section (so it can
    // be shared) without every click becoming a Back-button step.
    history.replaceState(null, "", `#${id}`)
  }

  return (
    <nav aria-label="Table of contents" className={className}>
      <ul ref={listRef} className="space-y-1 border-l border-border text-sm">
        {items.map((item) => {
          const isActive = item.id === active
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                data-toc-id={item.id}
                onClick={(e) => go(e, item.id)}
                aria-current={isActive ? "location" : undefined}
                style={{ paddingLeft: `${0.75 + item.level * 0.75}rem` }}
                className={`-ml-px block border-l py-0.5 pr-2 leading-snug transition-colors ${
                  isActive
                    ? "border-foreground font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
                // Built by headingsOf from escaped text and KaTeX output.
                dangerouslySetInnerHTML={{ __html: item.html }}
              />
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
