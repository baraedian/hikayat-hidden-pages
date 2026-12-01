# مغامرات إيدير — story library

An Arabic, RTL story library with an invitation-only administrator CMS. The final brand is centralized in `src/lib/library.ts`, using the owner-supplied trio artwork without alteration. React 19 and TanStack Start run the application; Lovable Cloud stores story data, media, and administrator identities. No children need an account.

## Implemented

- Searchable public library with ages 9–11 and reading-mode filters; published-only details and content.
- Four **private sample drafts** with brief replacement passages and neutral covers. No full story, historical claim, final character design, rating, or testimonial has been invented.
- One reader for illustrated pages and reflowing Arabic chapters, including RTL previous/next, contents, adjustable type, day/night themes, quiet reading, visible progress, and per-story local restoration.
- Administrator create/edit/preview/publish/unpublish/delete, ordered chapters/pages, cover and illustration uploads, alt text, and confirmed destructive actions.
- Server-validated administrator permissions and database row policies; private media references become readable only when their story is published. Published images use short-lived signed URLs (60 seconds). A previously issued URL can remain usable for its remaining lifetime after unpublishing; already downloaded images cannot be recalled.
- Publication rejects sample-marked stories, missing title/description, empty reading units, and uploaded images without alternative text.

## Reading-position calculation

**Illustrated:** completed page IDs / current total pages × 100, rounded. Moving forward marks the current page complete; the last page is completed only with the finish button. Merely opening a page does not complete it.

**Chapters:** chapters are weighted by the number of text characters in their paragraphs, excluding paragraph separators. Overall position is the character weight of preceding chapters plus the fraction reached in the active chapter, divided by total character weight. The active position is a stable chapter ID, paragraph index, and fractional distance through that paragraph. Scrolling records a reading **position**, not proof of comprehension. Forward navigation treats the chapter just left as complete; selecting another chapter relocates the reading position.

The guest browser stores only reading anchors, completed IDs, and an update time under `idir:reading:v1:<story-id>`. No child names, emails, or profiles are stored. Font changes and viewport resizing restore the paragraph-relative anchor, rather than an obsolete pixel offset. Removed chapter IDs reset safely. Browser storage can be cleared or blocked; the reader displays a warning when saving fails. Local progress is browser-specific, not cross-device.

## Make your account the first administrator

Public registration is disabled. No first-user-wins rule or automatic administrator assignment exists.

1. Answer the administrator email question in Lovable. Do not send a password in chat.
2. In **More → Users → Add user**, choose **Send invitation**, or **Create new user** if you prefer to choose your initial password there. Before sending an invitation, configure its return URL as `/auth/password` on this project's preview origin. Check **Users → Auth settings → Advanced** for the allowed return URLs. Default invitation links that land on the library are also handled when an invite session is detected.
3. Open your invitation and set a password; `/auth/password` handles invitation/recovery sessions. Password resets from `/auth` return there too.
4. Tell Lovable that the account exists and confirm its email. Lovable can verify the matching user and assign the protected `admin` role. Ordinary signed-in accounts cannot create or edit role rows.
5. Open `/admin`, sign in, and preview the four sample drafts. Replace each manuscript/illustration, remove the sample flag only when final, save, then explicitly publish that story.

If no administrator exists yet, the public library correctly remains empty. Story publication is distinct from publishing the website; this website remains unpublished until you request otherwise. Preview and eventual live website share the same Cloud database: publishing content affects both.

## Ownership and service locations

- **Code:** your Lovable project and, once connected, your GitHub repository. This is your source code.
- **Story metadata/text:** the `stories` table in Lovable Cloud. Ordered units are JSON, saved atomically with the story.
- **Images:** the private `story-media` bucket in Lovable Cloud. Unreferenced uploads remain private. Removing a story attempts folder-scoped media cleanup; deleting individual references does not immediately destroy the original file.
- **Administrator accounts:** Lovable Cloud Auth. Roles live separately in the protected `user_roles` table. No administrator credentials or privileged secrets are in browser code.
- **Guest progress:** only the visitor's browser, not Cloud.
- **Arabic fonts:** Google Fonts serves Noto Sans Arabic and Noto Naskh Arabic; system fonts are fallbacks.

Cloud uses the workspace's included monthly Cloud allowance; beyond that, database activity, storage, and transfer consume credits. This first version does not enable paid narration, payments, subscriptions, or other add-ons. Custom domain connections require an eligible paid Lovable plan; the domain registrar may charge separately. Check current workspace usage and plan before choosing paid services.

## Connect to your GitHub repository and export code

1. Open the project menu/settings and choose **GitHub → Connect GitHub**.
2. Authorize your account or organization, then connect this project. Lovable normally creates a new repository for this project rather than importing an existing repository.
3. If you need a particular existing repository, export/download the source and transfer its files using GitHub's normal workflow without copying repository metadata. Keep the connected repository as the canonical Lovable synchronization target unless the settings explicitly allow reconnection.
4. Clone the connected repository, or use GitHub's **Code → Download ZIP**, to export source. The repository includes application code and schema migration history, not live database rows or uploaded images.

## Back up database and media separately

- Database: **More → Database → Manage → Settings → Export data**. Store that export privately; it may include administrator-related data. Schema migrations alone are not a backup of story manuscripts.
- Media: **More → Storage → story-media**. Download all required original files, preserving folder paths. Keep a separate private media backup alongside your database export; exported cover paths are useful only if corresponding media files survive.
- Accounts: Cloud Auth owns administrator identities. Do not assume a story-table export preserves passwords or sessions. Restoring to a new backend can require reinviting administrators and restoring their roles.
- Local guest progress is not included in Cloud backups.

## Connect your own domain later

When you explicitly decide to launch, review content and permissions, publish the website, then open **Project settings → Domains → Connect domain**. Enter your domain and follow the DNS records displayed by Lovable at your registrar. Do not guess DNS records. Domain connection/ownership verification and certificate issuance must finish before considering the domain live. Review allowed invitation/password-reset return URLs for the new domain under Auth settings. Nothing in this implementation publishes the website or purchases a domain.

## Validation

Automated tests cover title search, age/mode filtering, sample/empty-content publication restrictions, required alt text, character-weighted chapter progress, completed illustrated pages, malformed storage, and independent local restoration. Routing tests ensure `/` is a real page.

Browser checks use a temporary administrator and private temporary draft, then delete both. Checked flows: real sign-in, four draft rows, creation/edit/save/reload, chapter reading and table of contents, previous navigation, mixed Arabic/Latin, font and theme controls, saved paragraph anchors after refresh, illustrated page navigation and refresh, and 390px phone overflow. Direct anonymous and non-admin requests check draft access, blocked modification, and role escalation. See `VALIDATION.md` for the latest results and limitations.

## Development

```sh
bun install
bun run dev
bunx vitest run --maxWorkers=2
```

Do not put private credentials in source. The committed `.env` contains only generated public browser connection values; privileged deployment credentials are managed by Lovable. Read `AGENTS.md` before changing permissions or data structures.
