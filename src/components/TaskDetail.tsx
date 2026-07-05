'use client';

import { useAppSelector } from '@/store/hooks';
import { selectSelectedTask } from '@/store/selectors';
import { StreamedSummary } from './StreamedSummary';
import { TaskStatus } from '@/types/task';

const STATUS_COLORS: Record<TaskStatus, string> = {
  [TaskStatus.InProgress]: 'bg-blue-100 text-blue-800',
  [TaskStatus.Done]:       'bg-green-100 text-green-800',
  [TaskStatus.QA]:         'bg-purple-100 text-purple-800',
  [TaskStatus.Todo]:       'bg-gray-100 text-gray-700',
  [TaskStatus.Blocked]:    'bg-red-100 text-red-800',
  [TaskStatus.Unknown]:    'bg-yellow-100 text-yellow-800',
};

export function TaskDetail() {
  const task = useAppSelector(selectSelectedTask);

  if (!task) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        Select a task to view details
      </div>
    );
  }

  const updatedDate = new Date(task.updatedAt).toLocaleString();
  const hasMeta     = Object.keys(task.meta).length > 0;

  return (
    <div className="p-4 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <p className="text-xs text-gray-400 font-mono mb-0.5">{task.id}</p>
          <h2 className="text-lg font-semibold text-gray-900">{task.title}</h2>
        </div>
        <span
          className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[task.status]}`}
        >
          {task.status}
        </span>
      </div>

      {/* Meta grid */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm mb-4">
        <div>
          <dt className="text-gray-500">Type</dt>
          <dd className="font-medium capitalize">{task.type}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Annotations</dt>
          <dd className="font-medium">{task.annotationCount}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Assignee</dt>
          <dd className="font-medium">{task.assignee?.name ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Updated</dt>
          <dd className="font-medium">{updatedDate}</dd>
        </div>
      </dl>

      {/* Optional free-form meta */}
      {hasMeta && (
        <div className="mb-4 text-xs bg-gray-50 rounded p-2 border border-gray-200">
          <p className="text-gray-500 font-semibold mb-1">Meta</p>
          {Object.entries(task.meta).map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <span className="text-gray-400">{k}:</span>
              <span className="text-gray-700">{String(v)}</span>
            </div>
          ))}
        </div>
      )}

      <StreamedSummary taskId={task.id} />
    </div>
  );
}
