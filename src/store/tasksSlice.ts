import {
  createEntityAdapter,
  createSlice,
  createAsyncThunk,
  PayloadAction,
} from '@reduxjs/toolkit';
import type { Task, TasksResponse, RawTasksResponse } from '@/types/task';
import { normalizeTask, normalizeStatus, normalizeTimestamp } from '@/lib/normalize';

// ── Entity adapter ────────────────────────────────────────────────────────────

// Task has an `id: string` field, so RTK 2.x infers the id automatically
export const tasksAdapter = createEntityAdapter<Task>();

// ── Slice state shape ────────────────────────────────────────────────────────

type SortField = 'updatedAt' | 'annotationCount';

type FilterState = {
  type: string;
  status: string;
  search: string;
};

type ExtraState = {
  total: number;           // total tasks reported by server (137)
  currentPage: number;     // client-side pagination cursor
  pageSize: number;
  sortBy: SortField;
  filters: FilterState;
  selectedTaskId: string | null;
  isStale: boolean;        // true while showing cached data before fresh fetch
  loadStatus: 'idle' | 'loading' | 'partial' | 'done' | 'error';
  loadError: string | null;
};

const initialExtra: ExtraState = {
  total: 0,
  currentPage: 1,
  pageSize: 20,
  sortBy: 'updatedAt',
  filters: { type: '', status: '', search: '' },
  selectedTaskId: null,
  isStale: false,
  loadStatus: 'idle',
  loadError: null,
};

// ── Thunk: load all pages ────────────────────────────────────────────────────

const PAGE_SIZE = 20;
const API_BASE = 'http://localhost:4000';

export const fetchAllTaskPages = createAsyncThunk(
  'tasks/fetchAllPages',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      // Page 1 first so we can derive total page count
      const firstRes = await fetch(`${API_BASE}/api/tasks?page=1&pageSize=${PAGE_SIZE}`);
      if (!firstRes.ok) throw new Error(`HTTP ${firstRes.status}`);
      const firstRaw: RawTasksResponse = await firstRes.json();
      const firstNorm: TasksResponse = {
        ...firstRaw,
        items: firstRaw.items.map(normalizeTask),
      };

      // Emit first page right away so the UI shows data immediately
      dispatch(tasksSlice.actions.upsertPage(firstNorm));

      const totalPages = Math.ceil(firstRaw.total / PAGE_SIZE);

      // Fetch remaining pages in parallel
      if (totalPages > 1) {
        const pages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
        await Promise.all(
          pages.map(async (page) => {
            const res = await fetch(`${API_BASE}/api/tasks?page=${page}&pageSize=${PAGE_SIZE}`);
            if (!res.ok) throw new Error(`HTTP ${res.status} on page ${page}`);
            const raw: RawTasksResponse = await res.json();
            dispatch(
              tasksSlice.actions.upsertPage({
                ...raw,
                items: raw.items.map(normalizeTask),
              }),
            );
          }),
        );
      }

      return firstNorm.total;
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

// ── Slice ─────────────────────────────────────────────────────────────────────

const tasksSlice = createSlice({
  name: 'tasks',
  initialState: tasksAdapter.getInitialState(initialExtra),
  reducers: {
    // Internal: called by fetchAllTaskPages as pages arrive
    upsertPage(state, action: PayloadAction<TasksResponse>) {
      tasksAdapter.upsertMany(state, action.payload.items);
      state.total = action.payload.total;
    },

    // Seed from IndexedDB cache on app mount (marks data as stale)
    loadCachedTasks(state, action: PayloadAction<Task[]>) {
      tasksAdapter.setAll(state, action.payload);
      state.isStale = true;
      state.loadStatus = 'partial';
    },

    // WebSocket: task.updated
    wsTaskUpdated(
      state,
      action: PayloadAction<{ id: string; status: string; updatedAt: number }>,
    ) {
      const { id, status, updatedAt } = action.payload;
      if (state.entities[id]) {
        tasksAdapter.updateOne(state, {
          id,
          changes: { status: normalizeStatus(status), updatedAt: normalizeTimestamp(updatedAt) },
        });
      }
      // Task not in store yet (e.g. on an unloaded page) — we skip the update.
      // It will be current on the next full load. Logging lets us verify in devtools.
      else {
        console.debug(`[ws] task.updated for unloaded task ${id} — skipped`);
      }
    },

    // WebSocket: task.assigned
    wsTaskAssigned(
      state,
      action: PayloadAction<{ id: string; assignee: { id: string; name: string } | null }>,
    ) {
      const { id, assignee } = action.payload;
      if (state.entities[id]) {
        tasksAdapter.updateOne(state, { id, changes: { assignee } });
      }
    },

    // WebSocket: annotation.created — increment count on the affected task
    wsAnnotationCreated(state, action: PayloadAction<{ taskId: string }>) {
      const task = state.entities[action.payload.taskId];
      if (task) {
        tasksAdapter.updateOne(state, {
          id: task.id,
          changes: { annotationCount: task.annotationCount + 1 },
        });
      }
    },

    setFilters(state, action: PayloadAction<Partial<FilterState>>) {
      state.filters = { ...state.filters, ...action.payload };
      state.currentPage = 1; // reset page when filter changes
    },
    setPage(state, action: PayloadAction<number>) {
      state.currentPage = action.payload;
    },
    setSortBy(state, action: PayloadAction<SortField>) {
      state.sortBy = action.payload;
      state.currentPage = 1;
    },
    setSelectedTask(state, action: PayloadAction<string | null>) {
      state.selectedTaskId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllTaskPages.pending, (state) => {
        state.loadStatus = 'loading';
        state.loadError = null;
      })
      .addCase(fetchAllTaskPages.fulfilled, (state) => {
        state.loadStatus = 'done';
        state.isStale = false;
      })
      .addCase(fetchAllTaskPages.rejected, (state, action) => {
        state.loadStatus = 'error';
        state.loadError = action.payload as string;
        state.isStale = false;
      });
  },
});

export const {
  loadCachedTasks,
  wsTaskUpdated,
  wsTaskAssigned,
  wsAnnotationCreated,
  setFilters,
  setPage,
  setSortBy,
  setSelectedTask,
} = tasksSlice.actions;

export default tasksSlice.reducer;
