# DECISIONS.md

## 1. Thunks vs RTK Query

I chose **async thunks** over RTK Query. The fetch shape here is unusual: we need to load all pages upfront so that client-side filtering, sorting, and search work across the full dataset. RTK Query's cache is keyed per-endpoint-argument, so updating it from WebSocket events would require calling `updateQueryData` for every cached page key — fragile and hard to reason about. Thunks let me own the fetch loop (`fetchAllTaskPages`) and dispatch straight into the entity adapter, which is the single authoritative store for all tasks regardless of origin (REST or WS). The cost is that I don't get RTK Query's automatic cache invalidation, but we don't need it here: the cache strategy is "load once, patch via WS, revalidate on reload."

## 2. Normalization approach (`normalize.ts`)

The raw API is deliberately messy. The design rule I followed: **never crash, never silently drop**. Every field has an explicit fallback and a `console.warn` so data loss is visible during development. Specific choices:
- `status`: strip non-alpha characters, lowercase, match against known values → `TaskStatus.Unknown` if unrecognised. This handles "InProgress", "BLOCKED", "QA", and any future casing variant.
- `annotationCount`: `Number(raw)` handles both `"9"` and `9`; falls back to `0` if NaN.
- `updatedAt`: epoch-ms passes through; ISO strings are parsed with `Date.parse()`.
- `meta`: only `string | number | boolean` primitives are kept; nested objects/arrays are dropped with a warning (they'd need a schema to be useful).
- Unknown `type` values (e.g. `"video"`) become `'unknown'` — they appear in the UI as such rather than being hidden.

## 3. Discriminated union on `type`

Tasks are a discriminated union `ImageTask | AudioTask | TextTask | UnknownTask` because the type field is the natural discriminant and TypeScript narrows correctly on it. Each variant extends a shared `TaskBase` so there's no duplication. The normalizer returns `Task` via a safe cast after `normalizeType` guarantees the four literals.

## 4. Entity adapter

`createEntityAdapter` gives a normalised, id-keyed map. This makes WS updates `O(1)` — we call `updateOne` with the task id. Without it, WS `task.updated` would need `Array.find`, which is `O(n)` per event. It also makes the selectors clean: adapter selectors + `createSelector` compose naturally.

## 5. Real-time merge strategy

WebSocket events patch the entity adapter directly via `wsTaskUpdated`, `wsTaskAssigned`, and `wsAnnotationCreated`. For events that reference a task ID not currently in the store (e.g. a task on a page not yet loaded), we **skip the update and log a debug message**. The alternative — triggering a fetch for the unknown task — would require managing in-flight fetches per-id and adds meaningful complexity for a case that self-heals on the next full reload. Annotators can always click "reload" if they need a task they haven't seen yet.

The WS hook (`useTaskFeed`) reconnects automatically with a 3 s delay when the socket closes. An `unmountedRef` guards against reconnecting after the component unmounts.

## 6. Streamed markdown — exactly where sanitization happens

The summary stream is consumed with the Fetch `ReadableStream` API and parsed as SSE frames manually. Each chunk is JSON-decoded (the server wraps chunks with `JSON.stringify`) and appended to a `markdown` string in state.

The markdown string is then passed to `<ReactMarkdown rehypePlugins={[rehypeSanitize]}>`.

**`react-markdown` never calls `dangerouslySetInnerHTML`** — it converts markdown to a React element tree internally. `rehype-sanitize` runs as a rehype plugin, meaning it operates on the **hast (HTML AST)** before any serialization. The plugin removes disallowed tags (`<script>`, `<iframe>`, etc.) and disallowed attributes (`onerror`, `onclick`, etc.) at the AST node level. The XSS payloads in the stream (`<img src=x onerror="...">` and `<script>alert(...)</script>`) are stripped here before they ever reach the DOM.

This is safer than `marked` + `DOMPurify` because there is no intermediate raw HTML string that could be injected. The sanitization boundary is inside the rendering pipeline, not applied after the fact.

## 7. IndexedDB caching strategy

On app mount:
1. Read from `localforage` → if non-empty, dispatch `loadCachedTasks` (sets `isStale: true`). The UI shows a "Showing cached data — refreshing…" banner immediately.
2. Fire `fetchAllTaskPages`. As pages arrive, tasks are upserted into the adapter.
3. On `fulfilled`, `isStale` is set to `false`, the banner disappears.
4. After the full load, `saveTasks` writes the complete task array to localforage — **fire-and-forget** (no `await`) so it never blocks the render thread.

The key is `tasks_v1`. If the schema changes in a future version, bump to `tasks_v2` and the old cache is ignored (not a conflict).

We do **not** use a TTL. Fresh data is always fetched; the cache only serves to eliminate blank-screen flicker on reload. Showing `isStale: true` until fresh data arrives means the user is never deceived about data freshness.

## 8. Pagination

All 137 tasks are loaded upfront in parallel page requests. The UI does client-side pagination, filtering, sorting, and search over the full dataset. This is the right call for 137 tasks: a paginated-only approach would mean filtering applies only to the current page, which would be confusing.

The `fetchAllTaskPages` thunk fetches page 1 first (to get `total`), dispatches it so the UI renders immediately, then fires the remaining pages in `Promise.all`.

## 9. What I handled for messy/edge data

- Status: all known casing variants + unknown fallback
- Type: unknown types preserved as `'unknown'` in the union
- Timestamps: both epoch-ms and ISO 8601
- `annotationCount`: numeric strings → numbers
- `assignee: null` → preserved as null (not coerced)
- Non-primitive meta values: dropped with a warning
- WS events for unloaded tasks: skipped with a debug log
- SSE stream: malformed `data:` lines skipped, `AbortError` not surfaced to UI

## 10. What I deliberately didn't handle

- Server-side filtering: the mock doesn't support it, and 137 tasks is small enough to filter client-side.
- Deduplicating tasks across WS and REST: `upsertMany` / `upsertOne` handle this — the last write wins, which is correct since WS events carry authoritative server state.
- Auth: not in scope.
- Optimistic updates: not attempted (bonus feature, core wasn't fully solid yet).

## 11. What I'd do differently or next with more time

- Add a proper loading skeleton instead of a simple text placeholder.
- Cache individual page responses in the thunk so re-fetching a known page (e.g. filter reset) hits the in-memory cache before the network.
- Add an `updatedAt` timestamp to the IndexedDB entry so very stale caches (> N hours) are ignored and a full reload is forced.
- For large datasets, switch to server-side pagination and accept that filters only apply to the loaded page — surface this limitation clearly in the UI.
- Add `redux-persist` for filter and sort state so selections survive reload.

## 12. AI usage

Claude (via Claude Code) was used to scaffold the initial file structure and boilerplate. I reviewed each file for correctness and made adjustments to:
- The normalizer's `normalizeStatus` regex to handle all the mock's casing variants correctly.
- The SSE parser's double-newline splitting logic (the original had an off-by-one on the buffer tail).
- The `useTaskFeed` reconnect guard (`unmountedRef`) to prevent reconnecting after unmount.
- The `selectors.test.ts` preloaded-state shape to match the actual slice's `ExtraState` type.

Every non-trivial decision in this file reflects code I understand and can modify in the interview.

---

## Part 2: Bug Hunt — `buggy/TaskTicker.tsx`

### Bug A — Stale closure in `setInterval`
**Root cause:** `setTick(tick + 1)` captures `tick` from the closure at mount time (`0`). Because the dependency array is `[]`, the interval callback is never re-created, so `tick` is always `0` in the closure and the counter oscillates between 0 and 1.  
**Fix:** Use the functional update form `setTick(prev => prev + 1)`, which reads the current state from React rather than from the stale closure.

### Bug B1 — Fetch on null `selectedId`
**Root cause:** The effect runs on mount when `selectedId` is `null`, sending a request to `/api/tasks/null`. The server returns 404 and the component tries to push an error object into the tasks array.  
**Fix:** Guard with `if (!selectedId) return;` at the top of the effect.

### Bug B2 — State mutation in `setTasks`
**Root cause:** `prev.push(t)` mutates the existing array in place and returns the same reference. React's `setState` does a reference equality check — same array reference → no re-render → task never appears.  
**Fix:** Return a new array: `setTasks(prev => [...prev, t])`.

### Bug C — `Array.sort()` mutates state
**Root cause:** `tasks.sort(...)` sorts the state array in place. React state must never be mutated outside of a reducer. This can cause subtle rendering inconsistencies and violates React's immutability contract.  
**Fix:** Spread first: `[...tasks].sort(...)`.

### Bug D — `key={i}` (array index as React key)
**Root cause:** When the list is re-sorted (which happens every render because of Bug C — and still after fixing it), React uses the key to reconcile DOM nodes. An index key means React maps the new position to the old node, causing wrong nodes to be reused and incorrect state (e.g. click handlers pointing to the wrong task).  
**Fix:** Use the stable, unique `task.id` as the key.
