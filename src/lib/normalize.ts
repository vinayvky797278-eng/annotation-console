import type { RawTask, Task, TaskType, TaskStatus as TS } from '@/types/task';
import { TaskStatus } from '@/types/task';

// ── Individual field normalizers ─────────────────────────────────────────────

export function normalizeType(raw: string): TaskType {
  const t = raw.toLowerCase().trim();
  if (t === 'image' || t === 'audio' || t === 'text') return t;
  // Any unrecognised type (e.g. "video") becomes 'unknown' — we log it so data
  // is never silently dropped, but we don't crash.
  console.warn(`[normalize] unknown task type: "${raw}" → 'unknown'`);
  return 'unknown';
}

export function normalizeStatus(raw: string): TS {
  // Strip non-alpha, lowercase, then match known values
  const s = raw.toLowerCase().replace(/[^a-z_]/g, '');
  if (s === 'in_progress' || s === 'inprogress') return TaskStatus.InProgress;
  if (s === 'done')                               return TaskStatus.Done;
  if (s === 'qa')                                 return TaskStatus.QA;
  if (s === 'todo')                               return TaskStatus.Todo;
  if (s === 'blocked')                            return TaskStatus.Blocked;
  console.warn(`[normalize] unknown task status: "${raw}" → 'unknown'`);
  return TaskStatus.Unknown;
}

export function normalizeTimestamp(raw: number | string): number {
  if (typeof raw === 'number') return raw;
  const parsed = Date.parse(raw);
  if (isNaN(parsed)) {
    // Bad timestamp: log it, return 0 so the task still appears rather than crash
    console.warn(`[normalize] unparseable timestamp: "${raw}" → 0`);
    return 0;
  }
  return parsed;
}

export function normalizeCount(raw: number | string): number {
  const n = Number(raw);
  if (isNaN(n)) {
    console.warn(`[normalize] unparseable annotationCount: "${raw}" → 0`);
    return 0;
  }
  return n;
}

function normalizeMeta(
  raw: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[k] = v;
    } else if (v !== null && v !== undefined) {
      // Non-primitive meta values (objects, arrays) are dropped.
      // We keep the key name in the warning so data loss is visible.
      console.warn(`[normalize] dropping non-primitive meta value for key: "${k}"`);
    }
  }
  return out;
}

// ── Main normalizer ──────────────────────────────────────────────────────────

export function normalizeTask(raw: RawTask): Task {
  const type = normalizeType(raw.type);
  const base = {
    id:              raw.id,
    title:           raw.title,
    status:          normalizeStatus(raw.status),
    assignee:        raw.assignee ?? null,
    annotationCount: normalizeCount(raw.annotationCount),
    updatedAt:       normalizeTimestamp(raw.updatedAt),
    meta:            normalizeMeta(raw.meta ?? {}),
  };
  // `type` is one of the four union literals — the cast is safe after normalizeType
  return { ...base, type } as Task;
}
