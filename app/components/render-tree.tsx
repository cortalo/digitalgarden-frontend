import katex from "katex"
import { TreeNode } from "@/lib/tree"
import { renderTikz } from "@/lib/tikz"
import { renderWavedrom } from "@/lib/wavedrom"
import { highlightCode } from "@/lib/highlight"
import { SvgBlock } from "@/app/components/svg-block"
import { Callout } from "@/app/components/callout"
import { DiagramError } from "@/app/components/diagram-error"
// TikZ SVGs don't draw glyphs as paths: their <text> elements name TeX
// fonts (font-family="cmmi10", "cmr7", ...) and hold each glyph's raw
// position in that font. Without these @font-face rules the browser
// falls back to an ordinary font and shows those positions as ASCII —
// cmmi10's ω sits at "!", so ω rendered as "!". The CSS ships with
// node-tikzjax alongside the BaKoMa TTFs it points at; Next bundles the
// TTFs as static assets and the browser only fetches the ones a page
// actually uses.
import "node-tikzjax/css/fonts.css"

// Walks a TreeNode produced by the backend's markdown parser and
// dispatches on node.type — this file should never need to know
// anything about markdown syntax itself, only about the tree shape.
// See CLAUDE.md: "What the backend API gives you."
export async function RenderTree({ node }: { node: TreeNode }) {
  const children = node.children?.map((child, i) => (
    <RenderTree key={i} node={child} />
  ))

  // Callouts carry their kind in the type name itself ("callout-todo")
  // rather than in a field, so they can't be a case in the switch below —
  // a prefix test is the whole point of that encoding, since it lets a
  // kind this file has no specific styling for still render as a callout
  // instead of falling through to the unsupported-node branch.
  if (node.type.startsWith("callout-")) {
    return (
      <Callout kind={node.type.slice("callout-".length)} text={node.text}>
        {children}
      </Callout>
    )
  }

  switch (node.type) {
    case "root":
      // max-w-none: prose's own ~65ch cap would otherwise double-constrain
      // the column independently of whatever width the page around it
      // chooses — the page's own max-w is the single source of truth.
      return <div className="prose max-w-none">{children}</div>
    case "heading": {
      const Tag = `h${node.depth ?? 1}` as keyof React.JSX.IntrinsicElements
      // scroll-mt: a table-of-contents jump lands with a little room
      // above the heading instead of flush against the viewport's top.
      return (
        <Tag id={node.id} className="scroll-mt-6">
          {children}
        </Tag>
      )
    }
    case "paragraph":
      return <p>{children}</p>
    case "blockquote":
      // Tailwind Typography already styles a bare <blockquote> inside
      // .prose, so this needs no classes of its own. Note that an
      // Obsidian callout is also a blockquote in the source; the backend
      // separates the two, and only a genuine quote reaches here.
      return <blockquote>{children}</blockquote>
    case "textBlock":
      // Renders without its own container — see the backend's
      // tree.go comment on ast.KindTextBlock for why this exists as
      // its own type instead of being folded into "paragraph".
      return <>{children}</>
    case "list": {
      const ListTag = node.ordered ? "ol" : "ul"
      return <ListTag>{children}</ListTag>
    }
    case "listItem":
      return <li>{children}</li>
    case "text":
      return <>{node.text}</>
    case "lineBreak":
      // A newline inside a paragraph. Obsidian (strict line breaks off,
      // its default) shows each one as a line break, so the page does too.
      return <br />
    case "image":
      // A plain <img>, not next/image: src is any host (an uploaded image
      // on Supabase Storage, or an external one the author linked), which
      // next/image would need allow-listed, and the backend doesn't know
      // an image's dimensions to give it. The width attribute is only the
      // author's explicit size; max-w-full + h-auto keep any image inside
      // the column at its own aspect ratio. my-0 overrides prose's large
      // image margins, which would push apart the lines around an image
      // that sits inline in a sentence. no-referrer: viewing a note
      // shouldn't tell an external image host which note it was.
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={node.src}
          alt={node.alt ?? ""}
          width={node.width}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="my-0 inline-block h-auto max-w-full align-middle"
        />
      )
    case "bold":
      return <strong>{children}</strong>
    case "italic":
      return <em>{children}</em>
    case "inlineCode":
      return <code>{node.text}</code>
    case "link":
      // Arbitrary external URL from user-authored content — new tab,
      // and noopener/noreferrer so the linked page can't reach back via
      // window.opener.
      return (
        <a href={node.href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      )
    case "inlineMath":
      return (
        <span
          dangerouslySetInnerHTML={{
            __html: katex.renderToString(node.text ?? "", {
              displayMode: false,
              throwOnError: false,
            }),
          }}
        />
      )
    case "mathBlock":
      return (
        <div
          dangerouslySetInnerHTML={{
            __html: katex.renderToString(node.text ?? "", {
              displayMode: true,
              throwOnError: false,
            }),
          }}
        />
      )
    case "codeBlock": {
      const html = await highlightCode(node.text ?? "", node.lang)
      return <div dangerouslySetInnerHTML={{ __html: html }} />
    }
    case "tikzBlock": {
      // Plugin node, same tier as Excalidraw will be: Go only extracts the
      // raw TikZ source and tags the type (see CLAUDE.md's "Node
      // rendering" section), compiling it to SVG is a frontend job.
      const source = node.text ?? ""
      const result = await renderTikz(source)
      if (!result.ok) return <DiagramError kind="TikZ" source={source} reason={result.reason} />
      return <div dangerouslySetInnerHTML={{ __html: result.svg }} />
    }
    case "svgBlock":
      // Raw SVG markup from the user's note (Obsidian's SVG Editor
      // plugin) — already renderable as-is, no compilation step like
      // tikzBlock. Sanitized client-side in SvgBlock — see lib/sanitize.ts
      // for why this can't happen here during server rendering.
      return <SvgBlock text={node.text ?? ""} />
    case "wavedromBlock": {
      // Plugin node like tikzBlock. The backend already normalized the
      // author's WaveJSON to strict JSON; turning that into an SVG is a
      // frontend job (lib/wavedrom.ts). The SVG still goes through
      // SvgBlock's client-side sanitizing — WaveDrom's rich text can
      // carry arbitrary markup, see lib/wavedrom.ts. overflow-x-auto
      // rather than scaling to fit: a long timing diagram shrunk to the
      // column width would make its labels unreadable.
      const source = node.text ?? ""
      const result = renderWavedrom(source)
      if (!result.ok) return <DiagramError kind="WaveDrom" source={source} reason={result.reason} />
      return <SvgBlock text={result.svg} className="my-6 overflow-x-auto" />
    }
    default:
      // An unrecognized node type should be visible, not silently
      // dropped — same reasoning as the backend's "unknown" fallback.
      return (
        <span className="text-red-500">
          [unsupported node: {node.type}]
        </span>
      )
  }
}
