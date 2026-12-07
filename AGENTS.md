<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Application architecture

- Link adventure collections to existing story IDs with their own choice picture and map settings; retain globally unique stop IDs and explicit optional clock years. Why: one reusable clock supports separate story artwork, dates, and device-local rewards without copying manuscripts.

- Render covers from untouched original private storage objects in a separate 3:4 frame; use unique upload paths, zero cover upload cache TTL, and fresh signed-URL cache revisions. Why: avoid lossy derivatives, intrinsic-ratio distortion, and stale replacement artwork without changing media access rules.

- Store the manually supplied undiacritized text alongside legacy text in page JSON; never derive either version, and project both only from the selected edition to prevent draft leakage.
- Keep a single narration player outside keyed pages; download through a fresh 60-second signed URL on Play into a disposable browser object URL so page turns, text switches, and later seeks cannot expire mid-story.
- Remember Arabic text mode separately from reading progress and theme; text switches preserve the saved unit and paragraph anchor.

- Store ordered story pages/chapters as validated JSON on each story; atomic saves keep ordering and publication consistent.
- Route public reads through anonymous RLS-scoped server functions and administrator reads/writes through authenticated role checks; never use privileged clients for ordinary content access.
- Keep all media in a private bucket; visitor access requires a published story reference, and signed display URLs expire after 60 seconds.
- Persist guest reading positions locally per story and locale using unit IDs and paragraph-relative anchors; keep the legacy Arabic key for existing readers.
- Use one reusable reader for public reading and protected previews; drafts never enter public loaders.
- Keep toolbar progress derived from the displayed unit index, separate from persisted reading history, so backward navigation remains accurate.
- Render illustrated units through one keyed spread; sample bottom-edge colors in the browser with theme fallbacks so image, text, and background stay synchronized without server image processing.

- Keep translations in linked RLS-protected edition rows; public projection functions filter publication before composing shared page order and artwork, preventing draft-text leakage.
- Save shared story data and all editions through one authenticated security-invoker transaction; validate every published edition against stable shared page IDs.
- Centralize interface language in the URL-backed language context; keep administrator interface preference independent from editor and preview content language.
- Public site layout is physically identical in every language: structural wrappers (header, hero, library toolbar) use dir="ltr" and only text containers take the locale's dir; the reader keeps its own direction. Why: the owner wants header and hero positions not to swap between languages.
- Header logos render as a stack of all locale logos with only the active one visible; keeps switching flash-free and preloads alternates.
- Theme is applied by an inline head script before render and stored separately from language.
- Library/Store site navigation uses fixed brand hex colours (#A62832 active, #6F625A muted, 1px underline) in light mode; on phones it moves to a centred row under the header. Why: must match the YouCan store header the owner links back from.
- Desktop header: language selector + theme toggle always upper-left, Library|Store always upper-right in every language. Why: owner wants fixed positions.
- Adventure map settings, places, quizzes and fact/character hotspots live in public-read, admin-write database tables; the protected map editor uploads original artwork to the private map-assets bucket and serves short-lived signed display URLs. Why: non-technical owners manage the journey without code changes, and private storage complies with workspace policy.
- Adventure map stamps, discovered hotspot IDs and permanent bonus stars persist only in browser localStorage; scene parallax, Ken Burns zoom, particles and ripples must be disabled for reduced motion. Why: children's progress never leaves the device, and uploaded artwork stays accessible without mandatory animation.
