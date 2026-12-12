import katex from "katex"
import { TreeNode } from "@/lib/tree"

export interface TocItem {
  id: string
  // The heading's text as HTML: plain text escaped, inline math already
  // rendered by KaTeX — here on the server, so the client sidebar doesn't
  // ship KaTeX just to draw a few labels.
  html: string
  // 0 for the note's shallowest heading level, +1 per level deeper —
  // relative, so a note whose top headings are ## isn't indented by one.
  level: number
}

// The deepest heading level the table of contents lists, relative to the
// note's shallowest one: three levels is enough to navigate by, and more
// makes the sidebar a second copy of the note.
const MAX_LEVEL = 2

// headingsOf lists every heading in the tree that has an anchor id, in
// document order.
export function headingsOf(tree: TreeNode): TocItem[] {
  const found: { id: string; html: string; depth: number }[] = []
  const visit = (n: TreeNode) => {
    if (n.type === "heading" && n.id) {
      found.push({ id: n.id, html: htmlOf(n).trim(), depth: n.depth ?? 1 })
    }
    n.children?.forEach(visit)
  }
  visit(tree)

  const top = Math.min(...found.map((h) => h.depth))
  return found
    .map((h) => ({ id: h.id, html: h.html, level: h.depth - top }))
    .filter((h) => h.level <= MAX_LEVEL)
}

// htmlOf is a heading's content without its formatting (bold, links, …):
// just its words, inline code as its source, and inline math rendered.
function htmlOf(n: TreeNode): string {
  if (n.type === "lineBreak") return " "
  if (n.type === "inlineMath") {
    return katex.renderToString(n.text ?? "", { throwOnError: false })
  }
  return escapeHtml(n.text ?? "") + (n.children ?? []).map(htmlOf).join("")
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}
