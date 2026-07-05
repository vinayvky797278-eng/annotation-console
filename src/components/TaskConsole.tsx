'use client';

import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchAllTaskPages, loadCachedTasks } from '@/store/tasksSlice';
import {
  selectLoadStatus,
  selectLoadError,
  selectIsStale,
  selectAllTasks,
} from '@/store/selectors';
import { loadCachedTasks as readCache, saveTasks } from '@/lib/cache';
import { store } from '@/store';
import { useTaskFeed } from '@/hooks/useTaskFeed';
import { FilterBar } from './FilterBar';
import { TaskList } from './TaskList';
import { TaskDetail } from './TaskDetail';

export function TaskConsole() {
  const dispatch    = useAppDispatch();
  const loadStatus  = useAppSelector(selectLoadStatus);
  const loadError   = useAppSelector(selectLoadError);
  const isStale     = useAppSelector(selectIsStale);
  const hasLoaded   = useRef(false);

  // Start WebSocket subscription
  useTaskFeed();

  useEffect(() => {
    if (hasLoaded.current) return;
    hasLoaded.current = true;

    async function init() {
      // 1. Warm the UI from IndexedDB immediately
      const cached = await readCache();
      if (cached && cached.length > 0) {
        dispatch(loadCachedTasks(cached));
      }

      // 2. Fetch fresh data from server (all pages)
      const result = await dispatch(fetchAllTaskPages());

      // 3. Persist to IndexedDB after successful load
      if (fetchAllTaskPages.fulfilled.match(result)) {
        saveTasks(selectAllTasks(store.getState()));
      }
    }

    init();
  }, [dispatch]);

  return (
    <div className="flex flex-col h-screen bg-white">
      {/* Top bar */}
      <header className="shrink-0 flex items-center gap-3 px-4 py-3 border-b border-gray-200 bg-white">
        <h1 className="text-base font-semibold text-gray-900">Annotation Console</h1>

        {isStale && (
          <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">
            Showing cached data — refreshing…
          </span>
        )}

        {loadStatus === 'loading' && !isStale && (
          <span className="text-xs text-gray-400">Loading…</span>
        )}

        {loadStatus === 'error' && (
          <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
            Error: {loadError}
          </span>
        )}
      </header>

      <FilterBar />

      {/* Main content: list + detail panel */}
      <div className="flex flex-1 overflow-hidden">
        {/* Task list — takes up remaining space */}
        <div className="flex-1 overflow-hidden border-r border-gray-200">
          {loadStatus === 'loading' && !isStale ? (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              Loading tasks…
            </div>
          ) : loadStatus === 'error' && !isStale ? (
            <div className="flex items-center justify-center h-full text-red-500 text-sm">
              Failed to load tasks. {loadError}
            </div>
          ) : (
            <TaskList />
          )}
        </div>

        {/* Detail panel — fixed width */}
        <div className="w-96 shrink-0 overflow-hidden">
          <TaskDetail />
        </div>
      </div>
    </div>
  );
}
