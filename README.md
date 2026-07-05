# Annotation Console

Frontend take-home: real-time annotation activity console.

## Running locally

### 1. Start the mock server

```bash
cd mock-server
npm install
npm run mock
# → http://localhost:4000  ws://localhost:4000/ws
```

### 2. Start the Next.js dev server

```bash
# from project root
npm install
npm run dev
# → http://localhost:3000
```

### 3. Run tests

```bash
npm test
```

## Stack

- **Next.js 15** (App Router) + **React 18** + **TypeScript** (strict)
- **Redux Toolkit** — async thunks + `createEntityAdapter` + `createSelector`
- **Tailwind CSS**
- **react-markdown** + **rehype-sanitize** — safe markdown rendering
- **localforage** — IndexedDB cache
- **Jest** + **React Testing Library**

## Project structure

```
src/
  types/task.ts          Domain types (discriminated union, TaskStatus enum)
  lib/normalize.ts       Raw API → clean internal model
  lib/cache.ts           localforage read/write helpers
  store/
    index.ts             configureStore
    tasksSlice.ts        Entity adapter + thunks + WS reducers
    selectors.ts         Memoized selectors (filter, sort, paginate)
    hooks.ts             Typed useAppDispatch / useAppSelector
  hooks/useTaskFeed.ts   WebSocket subscription with auto-reconnect
  components/
    TaskConsole.tsx      Root client component — data loading + layout
    FilterBar.tsx        Type / status / search / sort controls
    TaskList.tsx         Paginated table
    TaskDetail.tsx       Selected task panel
    StreamedSummary.tsx  SSE stream + react-markdown + rehype-sanitize
  app/
    providers.tsx        Redux <Provider> wrapper (client component)
    layout.tsx           Root layout
    page.tsx             Home page → <TaskConsole>
buggy/
  TaskTicker.tsx         Fixed version of the provided buggy component
__tests__/
  normalize.test.ts
  selectors.test.ts
  TaskList.test.tsx
DECISIONS.md             Architecture decisions + bug hunt write-up
```
