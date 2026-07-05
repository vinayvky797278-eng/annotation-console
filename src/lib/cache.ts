import localforage from 'localforage';
import type { Task } from '@/types/task';

const TASKS_KEY = 'tasks_v1';

localforage.config({ name: 'annotation-console', storeName: 'tasks' });

/**
 * Write tasks to IndexedDB. Fire-and-forget: we don't block the caller on this.
 * Called after a successful full-load so the cache is always the latest full set.
 */
export function saveTasks(tasks: Task[]): void {
  localforage.setItem(TASKS_KEY, tasks).catch((err) => {
    console.warn('[cache] failed to write tasks:', err);
  });
}

/**
 * Read cached tasks. Returns null on cache miss or error — callers treat null
 * as "no cache" and proceed to fetch normally.
 */
export async function loadCachedTasks(): Promise<Task[] | null> {
  try {
    return await localforage.getItem<Task[]>(TASKS_KEY);
  } catch (err) {
    console.warn('[cache] failed to read tasks:', err);
    return null;
  }
}
