import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import tasksReducer, { tasksAdapter } from '@/store/tasksSlice';
import { TaskList } from '@/components/TaskList';
import type { Task } from '@/types/task';
import { TaskStatus } from '@/types/task';

function makeTask(taskId: string, overrides: Partial<Task> = {}): Task {
  return {
    title: `Task ${taskId}`,
    type: 'image',
    status: TaskStatus.InProgress,
    assignee: { id: 'u1', name: 'Asha' },
    annotationCount: 1,
    updatedAt: Date.now(),
    meta: {},
    id: taskId,
    ...overrides,
  } as Task;
}

function renderWithStore(preloadedTasks: Task[], filters = {}) {
  const store = configureStore({
    reducer: { tasks: tasksReducer },
    preloadedState: {
      tasks: {
        ...tasksAdapter.setAll(tasksReducer(undefined, { type: '@@INIT' }), preloadedTasks),
        total: preloadedTasks.length,
        currentPage: 1,
        pageSize: 20,
        sortBy: 'updatedAt' as const,
        filters: { type: '', status: '', search: '', ...filters },
        selectedTaskId: null,
        isStale: false,
        loadStatus: 'done' as const,
        loadError: null,
      },
    },
  });
  return { store, ...render(<Provider store={store}><TaskList /></Provider>) };
}

describe('TaskList', () => {
  it('renders a row for each task', () => {
    renderWithStore([makeTask('t1'), makeTask('t2'), makeTask('t3')]);
    expect(screen.getAllByRole('row').length).toBeGreaterThanOrEqual(3); // header + data rows
  });

  it('shows empty state when no tasks match filters', () => {
    renderWithStore([makeTask('t1', { type: 'image' })], { type: 'audio' });
    expect(screen.getByText(/no tasks match/i)).toBeInTheDocument();
  });

  it('shows correct task titles', () => {
    renderWithStore([makeTask('t1'), makeTask('t2')]);
    expect(screen.getByText('Task t1')).toBeInTheDocument();
    expect(screen.getByText('Task t2')).toBeInTheDocument();
  });

  it('disables Prev on first page', () => {
    renderWithStore([makeTask('t1')]);
    expect(screen.getByRole('button', { name: /prev/i })).toBeDisabled();
  });

  it('disables Next when there is only one page', () => {
    renderWithStore([makeTask('t1')]);
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled();
  });

  it('filters by type update visible rows', () => {
    const tasks = [
      makeTask('i1', { type: 'image', title: 'Image task' }),
      makeTask('a1', { type: 'audio', title: 'Audio task' }),
    ];
    const store = configureStore({
      reducer: { tasks: tasksReducer },
      preloadedState: {
        tasks: {
          ...tasksAdapter.setAll(tasksReducer(undefined, { type: '@@INIT' }), tasks),
          total: tasks.length,
          currentPage: 1,
          pageSize: 20,
          sortBy: 'updatedAt' as const,
          filters: { type: 'audio', status: '', search: '' },
          selectedTaskId: null,
          isStale: false,
          loadStatus: 'done' as const,
          loadError: null,
        },
      },
    });
    render(<Provider store={store}><TaskList /></Provider>);
    expect(screen.queryByText('Image task')).not.toBeInTheDocument();
    expect(screen.getByText('Audio task')).toBeInTheDocument();
  });
});
