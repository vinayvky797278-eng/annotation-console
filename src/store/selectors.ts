import { createSelector } from '@reduxjs/toolkit';
import { tasksAdapter } from './tasksSlice';
import type { RootState } from './index';

// ── Adapter selectors ────────────────────────────────────────────────────────

const adapterSelectors = tasksAdapter.getSelectors((state: RootState) => state.tasks);

export const selectAllTasks   = adapterSelectors.selectAll;
export const selectTaskById   = adapterSelectors.selectById;
export const selectTasksTotal = adapterSelectors.selectTotal; // count of loaded tasks

// ── Primitive selectors ──────────────────────────────────────────────────────

export const selectFilters        = (s: RootState) => s.tasks.filters;
export const selectSortBy         = (s: RootState) => s.tasks.sortBy;
export const selectCurrentPage    = (s: RootState) => s.tasks.currentPage;
export const selectPageSize       = (s: RootState) => s.tasks.pageSize;
export const selectServerTotal    = (s: RootState) => s.tasks.total;
export const selectSelectedTaskId = (s: RootState) => s.tasks.selectedTaskId;
export const selectIsStale        = (s: RootState) => s.tasks.isStale;
export const selectLoadStatus     = (s: RootState) => s.tasks.loadStatus;
export const selectLoadError      = (s: RootState) => s.tasks.loadError;

// ── Derived selectors ────────────────────────────────────────────────────────

/** All tasks after applying active filters, search, and sort. */
export const selectFilteredSortedTasks = createSelector(
  [selectAllTasks, selectFilters, selectSortBy],
  (tasks, filters, sortBy) => {
    let result = tasks;

    if (filters.type) {
      result = result.filter((t) => t.type === filters.type);
    }
    if (filters.status) {
      result = result.filter((t) => t.status === filters.status);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        (t) => t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q),
      );
    }

    // Sort on a copy — never mutate state
    return [...result].sort((a, b) => {
      if (sortBy === 'annotationCount') return b.annotationCount - a.annotationCount;
      return b.updatedAt - a.updatedAt;
    });
  },
);

/** One page of the filtered+sorted set for the current page cursor. */
export const selectPagedTasks = createSelector(
  [selectFilteredSortedTasks, selectCurrentPage, selectPageSize],
  (tasks, page, pageSize) => tasks.slice((page - 1) * pageSize, page * pageSize),
);

/** Total count after filtering — drives pagination controls. */
export const selectFilteredTotal = createSelector(
  [selectFilteredSortedTasks],
  (tasks) => tasks.length,
);

/** The currently selected Task entity (or undefined). */
export const selectSelectedTask = createSelector(
  [(s: RootState) => s.tasks.entities, selectSelectedTaskId],
  (entities, id) => (id ? entities[id] : undefined),
);

/** Tasks-per-status breakdown for any derived metric display. */
export const selectCountsByStatus = createSelector([selectAllTasks], (tasks) => {
  const counts: Record<string, number> = {};
  for (const t of tasks) {
    counts[t.status] = (counts[t.status] ?? 0) + 1;
  }
  return counts;
});
