// ── Raw shapes from the API (messy, untrusted) ──────────────────────────────

export type RawAssignee = { id: string; name: string } | null;

export type RawTask = {
  id: string;
  title: string;
  type: string;          // may be anything, including unknown values like "video"
  status: string;        // inconsistent casing: "InProgress", "BLOCKED", "QA", etc.
  assignee: RawAssignee;
  annotationCount: number | string;  // sometimes sent as a string
  updatedAt: number | string;        // epoch-ms number OR ISO 8601 string
  meta: Record<string, unknown>;     // free-form, values may be non-primitive
};

export type RawTasksResponse = {
  page: number;
  pageSize: number;
  total: number;
  items: RawTask[];
};

// ── Clean internal model ─────────────────────────────────────────────────────

export type TaskType = 'image' | 'audio' | 'text' | 'unknown';

export enum TaskStatus {
  InProgress = 'in_progress',
  Done       = 'done',
  QA         = 'qa',
  Todo       = 'todo',
  Blocked    = 'blocked',
  Unknown    = 'unknown',  // fallback for values we don't recognise
}

export type Assignee = { id: string; name: string };

// Shared base — all task variants carry these fields
type TaskBase = {
  id: string;
  title: string;
  status: TaskStatus;
  assignee: Assignee | null;
  annotationCount: number;
  updatedAt: number;   // always epoch-ms after normalisation
  meta: Record<string, string | number | boolean>;
};

// Discriminated union on `type` — lets TypeScript narrow correctly
export type ImageTask   = TaskBase & { type: 'image' };
export type AudioTask   = TaskBase & { type: 'audio' };
export type TextTask    = TaskBase & { type: 'text' };
export type UnknownTask = TaskBase & { type: 'unknown' };

export type Task = ImageTask | AudioTask | TextTask | UnknownTask;

// ── Pagination response ──────────────────────────────────────────────────────

export type TasksResponse = {
  page: number;
  pageSize: number;
  total: number;
  items: Task[];
};

// ── WebSocket event shapes ───────────────────────────────────────────────────

export type TaskUpdatedEvent = {
  kind: 'task.updated';
  payload: { id: string; status: string; updatedAt: number };
};

export type TaskAssignedEvent = {
  kind: 'task.assigned';
  payload: { id: string; assignee: RawAssignee };
};

export type AnnotationCreatedEvent = {
  kind: 'annotation.created';
  payload: { taskId: string; by: string; at: number };
};

export type WsEvent = TaskUpdatedEvent | TaskAssignedEvent | AnnotationCreatedEvent;
