# DECISIONS.md

## 1. Thunks vs RTK Query

I used **async thunks** instead of RTK Query.

We need to load all 137 tasks upfront so client-side filtering, sorting, and search work across the full dataset. RTK Query caches data per page — patching it from WebSocket events would mean updating every page's cache separately, which gets messy fast. Thunks give us one simple flow: fetch all pages → dump everything into a single entity adapter → WebSocket events patch that same adapter. Clean, predictable.

**Trade-off:** We write loading/error state manually instead of getting it for free from RTK Query. Worth it here.

---

## 2. Normalizer (`normalize.ts`)

The API sends messy data on purpose. Our rule: **never crash, never silently lose data.**

Every bad value gets a safe fallback + a `console.warn` so it's visible during development:

| Field | Problem | Fix |
|---|---|---|
| `status` | "InProgress", "BLOCKED", "QA" — inconsistent casing | Lowercase + strip symbols → match known values → `Unknown` if unrecognised |
| `updatedAt` | Sometimes a number (epoch ms), sometimes an ISO string | `typeof` check → `Date.parse()` for strings → `0` if unparseable |
| `annotationCount` | Sometimes sent as `"9"` (string) | `Number(raw)` → `0` if NaN |
| `type` | "video" is not in our system | Becomes `'unknown'` — still shows in UI |
| `meta` | Free-form, can be anything | Keep only primitives, drop the rest with a warning |

---

## 3. Why a discriminated union for Task type?

```ts
type Task = ImageTask | AudioTask | TextTask | UnknownTask
```

The `type` field is the natural way to split tasks. TypeScript can narrow the type inside an `if (task.type === 'image')` block — so type-specific fields are safe at compile time. A single interface with everything optional gives no safety guarantees.

---

## 4. Entity Adapter

Instead of storing tasks as a plain array, `createEntityAdapter` stores them as a map:
```
{ ids: ["t1", "t2"], entities: { "t1": {...}, "t2": {...} } }
```

When a WebSocket event says "task t55 changed" — we jump straight to `entities["t55"]` in **O(1)**. With a plain array we'd have to loop through all 137 tasks every time.

---

## 5. Real-time (WebSocket)

WebSocket events directly patch the entity adapter. Three event types:
- `task.updated` → update status + timestamp
- `task.assigned` → update assignee
- `annotation.created` → increment annotation count

**Edge case — event for a task not in the store:** We skip it and log a debug message. The task might be on a page not yet loaded. It self-heals on next full reload. Triggering a fetch for every unknown task ID would add a lot of complexity for a rare case.

The hook reconnects automatically after 3 seconds if the socket drops. An `unmountedRef` prevents reconnecting after the component unmounts.

---

## 6. Streamed Markdown — XSS Safety

The server deliberately injects XSS into the stream:
```
<img src=x onerror="alert('xss')">
<script>alert('xss-script')</script>
```

**How we block it:**

We use `react-markdown` + `rehype-sanitize`.

- `react-markdown` **never calls `dangerouslySetInnerHTML`** — it converts markdown directly to React elements.
- `rehype-sanitize` runs as a plugin on the HTML syntax tree (hast) **before** anything reaches the DOM. It strips unsafe tags (`<script>`, `<iframe>`) and unsafe attributes (`onerror`, `onclick`) at the tree level.

By the time React renders anything, the dangerous content is already gone.

> This is safer than `marked + DOMPurify` which sanitizes a raw HTML string — a less reliable boundary.

---

## 7. IndexedDB Cache (localforage)

On every app load:

1. **Read cache immediately** → show tasks right away (marked as stale with a banner)
2. **Fetch fresh data** → as pages load, replace cached data
3. **Banner disappears** when fresh data is fully loaded
4. **Write to cache** after full load — fire-and-forget (no `await`) so it doesn't block the UI

Cache key is `tasks_v1`. If the data shape changes, bump to `tasks_v2` — old cache is ignored automatically.

---

## 8. Pagination

All 137 tasks are loaded upfront. Filtering and pagination happen on the client.

Why not server-side pagination? Because then filtering by "audio" would only search the current page — missing audio tasks on other pages. For 137 tasks, loading everything once is fast enough.

Page 1 is fetched first and shown immediately. Remaining pages load in parallel via `Promise.all`.

---

## 9. What I handled

- All status casing variants from the mock
- Mixed timestamp formats (epoch ms + ISO string)
- `annotationCount` as string or number
- `assignee: null` (unassigned tasks)
- Unknown task types (shown as `'unknown'`)
- WebSocket events for unloaded tasks (skipped gracefully)
- Stream errors and task-switch cancellation (AbortController)

## 10. What I skipped (intentionally)

- **Server-side filtering** — mock doesn't support it; 137 tasks is fine client-side
- **Auth** — out of scope
- **Optimistic updates** — bonus feature; core needed to be solid first

## 11. What I'd improve with more time

- Loading skeleton instead of plain text placeholder
- TTL on IndexedDB cache so very old caches force a fresh load
- `redux-persist` to save filter/sort selections across reloads
- Proper error retry on failed page fetches

## 12. AI Usage

Claude Code was used to scaffold file structure and boilerplate. I reviewed and adjusted:
- The `normalizeStatus` logic to handle all mock casing variants
- The SSE buffer-splitting logic (off-by-one on the frame tail)
- The `unmountedRef` guard in `useTaskFeed`
- Test preloaded-state shape to match the slice's actual type

Every decision here is something I understand and can explain or modify live.

---

## Part 2: Bug Hunt — `buggy/TaskTicker.tsx`

### Bug A — Stale closure (counter never works)
`setTick(tick + 1)` with `[]` deps captures `tick = 0` forever — counter never goes past 1.
**Fix:** `setTick(prev => prev + 1)` — reads current value from React, not the closure.

### Bug B1 — Fetch fires when nothing is selected
On mount `selectedId` is `null` → requests `/api/tasks/null` → 404.
**Fix:** `if (!selectedId) return;` at the top of the effect.

### Bug B2 — Mutating state causes no re-render
`prev.push(t)` mutates the same array → same reference → React skips re-render → task never appears.
**Fix:** `setTasks(prev => [...prev, t])` — new array = new reference = re-render.

### Bug C — Sort mutates state
`tasks.sort()` sorts in place, directly modifying React state.
**Fix:** `[...tasks].sort(...)` — copy first, then sort.

### Bug D — Index used as React key
`key={i}` means keys are based on position. When the list re-sorts, React reuses the wrong DOM nodes.
**Fix:** `key={t.id}` — stable, unique identifier.

### Extra — No fetch cleanup
If `selectedId` changes before the fetch completes, the stale response still runs and adds the wrong task.
**Fix:** Added `AbortController` to cancel the old fetch when `selectedId` changes.
