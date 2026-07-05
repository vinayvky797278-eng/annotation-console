import { configureStore } from '@reduxjs/toolkit';
import tasksReducer, { tasksAdapter } from '@/store/tasksSlice';
import {
  selectFilteredSortedTasks,
  selectPagedTasks,
  selectFilteredTotal,
} from '@/store/selectors';
import type { Task } from '@/types/task';
import { TaskStatus } from '@/types/task';

function makeTask(overrides: Partial<Task> & { id: string }): Task {
  const { id } = overrides;
  return {
    title: `Task ${id}`,
    type: 'image',
    status: TaskStatus.InProgress,
    assignee: null,
    annotationCount: 0,
    updatedAt: 1000,
    meta: {},
    ...overrides,
  } as Task;
}

function buildStore(tasks: Task[], filters = {}, sortBy: 'updatedAt' | 'annotationCount' = 'updatedAt') {
  const store = configureStore({ reducer: { tasks: tasksReducer } });
  // Seed tasks via adapter directly
  const preloadedState = tasksAdapter.setAll(
    tasksReducer(undefined, { type: '@@INIT' }),
    tasks,
  );
  // Re-create store with preloaded state
  return configureStore({
    reducer: { tasks: tasksReducer },
    preloadedState: { tasks: { ...preloadedState, filters: { type: '', status: '', search: '', ...filters }, sortBy } },
  });
}

describe('selectFilteredSortedTasks', () => {
  const tasks = [
    makeTask({ id: 't1', type: 'image', status: TaskStatus.Done, updatedAt: 300 }),
    makeTask({ id: 't2', type: 'audio', status: TaskStatus.InProgress, updatedAt: 100 }),
    makeTask({ id: 't3', type: 'image', status: TaskStatus.InProgress, updatedAt: 200 }),
  ];

  it('returns all tasks when no filters active', () => {
    const store = buildStore(tasks);
    expect(selectFilteredSortedTasks(store.getState())).toHaveLength(3);
  });

  it('filters by type', () => {
    const store = buildStore(tasks, { type: 'image' });
    const result = selectFilteredSortedTasks(store.getState());
    expect(result).toHaveLength(2);
    expect(result.every((t) => t.type === 'image')).toBe(true);
  });

  it('filters by status', () => {
    const store = buildStore(tasks, { status: TaskStatus.InProgress });
    const result = selectFilteredSortedTasks(store.getState());
    expect(result).toHaveLength(2);
  });

  it('sorts by updatedAt descending by default', () => {
    const store = buildStore(tasks);
    const ids = selectFilteredSortedTasks(store.getState()).map((t) => t.id);
    expect(ids).toEqual(['t1', 't3', 't2']);
  });

  it('sorts by annotationCount descending', () => {
    const withCounts = [
      makeTask({ id: 'a', annotationCount: 5, updatedAt: 1 }),
      makeTask({ id: 'b', annotationCount: 10, updatedAt: 2 }),
      makeTask({ id: 'c', annotationCount: 1, updatedAt: 3 }),
    ];
    const store = buildStore(withCounts, {}, 'annotationCount');
    const ids = selectFilteredSortedTasks(store.getState()).map((t) => t.id);
    expect(ids).toEqual(['b', 'a', 'c']);
  });

  it('filters by search (title substring)', () => {
    const store = buildStore(tasks, { search: 't1' });
    expect(selectFilteredSortedTasks(store.getState())).toHaveLength(1);
  });
});

describe('selectPagedTasks', () => {
  const tasks = Array.from({ length: 25 }, (_, i) =>
    makeTask({ id: `t${i}`, updatedAt: i }),
  );

  it('returns the first page', () => {
    const store = buildStore(tasks);
    expect(selectPagedTasks(store.getState())).toHaveLength(20);
  });

  it('returns correct count for last page', () => {
    const store = configureStore({
      reducer: { tasks: tasksReducer },
      preloadedState: {
        tasks: {
          ...tasksAdapter.setAll(tasksReducer(undefined, { type: '@@INIT' }), tasks),
          filters: { type: '', status: '', search: '' },
          sortBy: 'updatedAt' as const,
          currentPage: 2,
          pageSize: 20,
          total: 25,
          selectedTaskId: null,
          isStale: false,
          loadStatus: 'done' as const,
          loadError: null,
        },
      },
    });
    expect(selectPagedTasks(store.getState())).toHaveLength(5);
  });
});
