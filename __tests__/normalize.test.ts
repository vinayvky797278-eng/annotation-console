import { normalizeTask, normalizeStatus, normalizeTimestamp, normalizeCount } from '@/lib/normalize';
import { TaskStatus } from '@/types/task';
import type { RawTask } from '@/types/task';

const base: RawTask = {
  id: 't1',
  title: 'Task 1',
  type: 'image',
  status: 'in_progress',
  assignee: { id: 'u1', name: 'Asha' },
  annotationCount: 3,
  updatedAt: 1719600000000,
  meta: {},
};

describe('normalizeStatus', () => {
  it('handles canonical in_progress', () => {
    expect(normalizeStatus('in_progress')).toBe(TaskStatus.InProgress);
  });
  it('handles InProgress (mixed case)', () => {
    expect(normalizeStatus('InProgress')).toBe(TaskStatus.InProgress);
  });
  it('handles BLOCKED (upper case)', () => {
    expect(normalizeStatus('BLOCKED')).toBe(TaskStatus.Blocked);
  });
  it('handles QA', () => {
    expect(normalizeStatus('QA')).toBe(TaskStatus.QA);
  });
  it('handles done', () => {
    expect(normalizeStatus('done')).toBe(TaskStatus.Done);
  });
  it('handles todo', () => {
    expect(normalizeStatus('todo')).toBe(TaskStatus.Todo);
  });
  it('falls back to unknown for unrecognised values', () => {
    expect(normalizeStatus('pending_review')).toBe(TaskStatus.Unknown);
  });
});

describe('normalizeTimestamp', () => {
  it('passes through epoch-ms numbers unchanged', () => {
    expect(normalizeTimestamp(1719600000000)).toBe(1719600000000);
  });
  it('parses ISO strings to epoch-ms', () => {
    const ts = 1719600000000;
    expect(normalizeTimestamp(new Date(ts).toISOString())).toBe(ts);
  });
  it('returns 0 for unparseable strings without throwing', () => {
    expect(normalizeTimestamp('not-a-date')).toBe(0);
  });
});

describe('normalizeCount', () => {
  it('passes through numeric values', () => {
    expect(normalizeCount(42)).toBe(42);
  });
  it('parses numeric strings', () => {
    expect(normalizeCount('42')).toBe(42);
  });
  it('returns 0 for non-numeric strings', () => {
    expect(normalizeCount('abc')).toBe(0);
  });
});

describe('normalizeTask', () => {
  it('produces correct type for image', () => {
    expect(normalizeTask(base).type).toBe('image');
  });

  it('maps unknown type to "unknown"', () => {
    expect(normalizeTask({ ...base, type: 'video' }).type).toBe('unknown');
  });

  it('normalises string annotationCount to number', () => {
    expect(normalizeTask({ ...base, annotationCount: '9' }).annotationCount).toBe(9);
  });

  it('normalises ISO updatedAt to epoch-ms', () => {
    const ts = 1719600000000;
    const task = normalizeTask({ ...base, updatedAt: new Date(ts).toISOString() });
    expect(task.updatedAt).toBe(ts);
  });

  it('treats null assignee as null', () => {
    expect(normalizeTask({ ...base, assignee: null }).assignee).toBeNull();
  });

  it('normalises InProgress status', () => {
    expect(normalizeTask({ ...base, status: 'InProgress' }).status).toBe(TaskStatus.InProgress);
  });

  it('normalises BLOCKED status', () => {
    expect(normalizeTask({ ...base, status: 'BLOCKED' }).status).toBe(TaskStatus.Blocked);
  });

  it('drops non-primitive meta values without crashing', () => {
    const task = normalizeTask({ ...base, meta: { ok: 'yes', nested: { a: 1 } } });
    expect(task.meta).toEqual({ ok: 'yes' });
  });
});
