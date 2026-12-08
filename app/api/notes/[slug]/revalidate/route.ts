import { revalidateTag } from "next/cache"
import { getNoteAuthorUncached, getTokenUserId, noteCacheTag } from "@/lib/api"

// POST /api/notes/:slug/revalidate — drops the cached copy of one note,
// like the note page's Refresh button, for a caller outside the site: the
// backend's command-line publish script calls it right after publishing
// or updating a note, since getNote() caches each note indefinitely and
// the page would otherwise keep showing the old version.
//
// Same rule as the Refresh button: only the note's author. The caller
// sends the backend token the site itself uses; this server can't verify
// that JWT (it doesn't hold the secret), so the backend says whose it is.
// A slug with no note is allowed for any valid token: it clears a cached
// 404 left over from before the note was published.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params

  const authorization = request.headers.get("authorization")
  if (!authorization?.startsWith("Bearer ")) {
    return Response.json({ error: "missing bearer token" }, { status: 401 })
  }
  const userId = await getTokenUserId(authorization)
  if (userId === null) {
    return Response.json({ error: "invalid token" }, { status: 401 })
  }

  const authorId = await getNoteAuthorUncached(slug)
  if (authorId !== null && authorId !== userId) {
    return Response.json({ error: "forbidden" }, { status: 403 })
  }

  // expire: 0 drops the entry now, so the next visit refetches before
  // rendering — revalidateTag(tag, "max") would keep serving the stale
  // copy while refreshing in the background (see the note page's comment
  // on updateTag, which is the Server Action equivalent of this).
  revalidateTag(noteCacheTag(slug), { expire: 0 })
  return Response.json({ revalidated: true })
}
