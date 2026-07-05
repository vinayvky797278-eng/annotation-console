'use client';

import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  selectPagedTasks,
  selectFilteredTotal,
  selectCurrentPage,
  selectPageSize,
  selectSelectedTaskId,
} from '@/store/selectors';
import { setPage, setSelectedTask } from '@/store/tasksSlice';
import type { Task } from '@/types/task';
import { TaskStatus } from '@/types/task';

const STATUS_BADGE: Record<TaskStatus, string> = {
  [TaskStatus.InProgress]: 'bg-blue-100 text-blue-700',
  [TaskStatus.Done]:       'bg-green-100 text-green-700',
  [TaskStatus.QA]:         'bg-purple-100 text-purple-700',
  [TaskStatus.Todo]:       'bg-gray-100 text-gray-600',
  [TaskStatus.Blocked]:    'bg-red-100 text-red-700',
  [TaskStatus.Unknown]:    'bg-yellow-100 text-yellow-700',
};

function TaskRow({ task, selected }: { task: Task; selected: boolean }) {
  const dispatch = useAppDispatch();
  return (
    <tr
      role="row"
      onClick={() => dispatch(setSelectedTask(selected ? null : task.id))}
      className={`cursor-pointer border-b border-gray-100 text-sm transition-colors
        ${selected ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
    >
      <td className="px-3 py-2 font-mono text-xs text-gray-400">{task.id}</td>
      <td className="px-3 py-2 font-medium text-gray-900 max-w-xs truncate">{task.title}</td>
      <td className="px-3 py-2 capitalize text-gray-600">{task.type}</td>
      <td className="px-3 py-2">
        <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_BADGE[task.status]}`}>
          {task.status}
        </span>
      </td>
      <td className="px-3 py-2 text-gray-600">{task.assignee?.name ?? '—'}</td>
      <td className="px-3 py-2 text-right text-gray-600">{task.annotationCount}</td>
      <td className="px-3 py-2 text-xs text-gray-400 whitespace-nowrap">
        {new Date(task.updatedAt).toLocaleString()}
      </td>
    </tr>
  );
}

export function TaskList() {
  const dispatch     = useAppDispatch();
  const tasks        = useAppSelector(selectPagedTasks);
  const total        = useAppSelector(selectFilteredTotal);
  const page         = useAppSelector(selectCurrentPage);
  const pageSize     = useAppSelector(selectPageSize);
  const selectedId   = useAppSelector(selectSelectedTaskId);
  const totalPages   = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-left border-collapse" role="grid">
          <thead className="bg-gray-100 text-xs text-gray-500 uppercase sticky top-0">
            <tr>
              <th className="px-3 py-2">ID</th>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Assignee</th>
              <th className="px-3 py-2 text-right">Annotations</th>
              <th className="px-3 py-2">Updated</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-gray-400 text-sm">
                  No tasks match the current filters.
                </td>
              </tr>
            ) : (
              tasks.map((t) => (
                <TaskRow key={t.id} task={t} selected={t.id === selectedId} />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="shrink-0 flex items-center justify-between px-4 py-2 border-t border-gray-200 bg-white text-sm">
        <span className="text-gray-500">
          {total} task{total !== 1 ? 's' : ''}
          {total > 0 && ` · page ${page} of ${totalPages}`}
        </span>
        <div className="flex gap-1">
          <button
            onClick={() => dispatch(setPage(page - 1))}
            disabled={page <= 1}
            className="px-2 py-1 rounded border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
          >
            ‹ Prev
          </button>
          <button
            onClick={() => dispatch(setPage(page + 1))}
            disabled={page >= totalPages}
            className="px-2 py-1 rounded border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
          >
            Next ›
          </button>
        </div>
      </div>
    </div>
  );
}
