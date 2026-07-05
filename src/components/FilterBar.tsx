'use client';

import { TaskStatus } from '@/types/task';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setFilters, setSortBy } from '@/store/tasksSlice';
import { selectFilters, selectSortBy } from '@/store/selectors';

const TASK_TYPES = ['image', 'audio', 'text', 'unknown'] as const;
const TASK_STATUSES = Object.values(TaskStatus);

export function FilterBar() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectFilters);
  const sortBy  = useAppSelector(selectSortBy);

  return (
    <div className="flex flex-wrap gap-3 p-3 bg-gray-50 border-b border-gray-200">
      {/* Search */}
      <input
        type="search"
        placeholder="Search by title or ID…"
        value={filters.search}
        onChange={(e) => dispatch(setFilters({ search: e.target.value }))}
        className="flex-1 min-w-40 rounded border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />

      {/* Type filter */}
      <select
        aria-label="Filter by type"
        value={filters.type}
        onChange={(e) => dispatch(setFilters({ type: e.target.value }))}
        className="rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <option value="">All types</option>
        {TASK_TYPES.map((t) => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>

      {/* Status filter */}
      <select
        aria-label="Filter by status"
        value={filters.status}
        onChange={(e) => dispatch(setFilters({ status: e.target.value }))}
        className="rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <option value="">All statuses</option>
        {TASK_STATUSES.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>

      {/* Sort */}
      <select
        aria-label="Sort by"
        value={sortBy}
        onChange={(e) => dispatch(setSortBy(e.target.value as 'updatedAt' | 'annotationCount'))}
        className="rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <option value="updatedAt">Sort: last updated</option>
        <option value="annotationCount">Sort: annotation count</option>
      </select>
    </div>
  );
}
