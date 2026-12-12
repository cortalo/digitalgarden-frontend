// Mirrors internal/markdown.Node in digitalgarden-backend exactly — this
// is the JSON shape the backend's Parse() produces. Keep these two
// definitions in sync by hand for now; there's no shared schema yet.
export interface TreeNode {
  type: string
  depth?: number
  text?: string
  lang?: string
  href?: string
  ordered?: boolean
  // "image" nodes only. src is always an absolute http(s) URL: the backend
  // resolves a note's local images to their uploaded copies before it
  // stores the tree. width is the author's explicit size (Obsidian's
  // `![[x.png|300]]`), absent when they didn't give one.
  src?: string
  alt?: string
  width?: number
  // "heading" nodes only: the heading's anchor, unique within the note.
  // Absent on trees parsed before the backend started generating it.
  id?: string
  children?: TreeNode[]
}
