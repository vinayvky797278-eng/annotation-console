import React, { useEffect, useState } from "react";

type Task = { id: string; title: string; updatedAt: number };

export function TaskTicker({ apiBase }: { apiBase: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // (A) FIXED: stale closure — original used setTick(tick + 1) with [] deps,
  // so `tick` was always 0 in the closure and the counter never advanced past 1.
  // Functional update form captures no external state, so it always increments correctly.
  useEffect(() => {
    const id = setInterval(() => {
      setTick((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // (B) FIXED bug 1: fetch was called even when selectedId is null (on mount),
  // causing a request to /api/tasks/null which returns 404.
  // FIXED bug 2: prev.push(t) mutated the existing array and returned the same
  // reference — React performs a reference equality check on setState, so the
  // same array reference means no re-render. Spreading into a new array fixes it.
  // Also added AbortController cleanup to avoid applying stale fetches if
  // selectedId changes before the in-flight request resolves.
  useEffect(() => {
    if (!selectedId) return;

    const controller = new AbortController();

    fetch(`${apiBase}/api/tasks/${selectedId}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((t: Task) => {
        setTasks((prev) => [...prev, t]); // return new array, not the mutated original
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          console.error("[TaskTicker] fetch failed:", err);
        }
      });

    return () => controller.abort();
  }, [selectedId, apiBase]);

  // (C) FIXED: tasks.sort() sorts in place, directly mutating the state array.
  // React state must not be mutated outside of a reducer. Spread to a new array first.
  const sorted = [...tasks].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <ul>
      {sorted.map((t) => (
        // FIXED: key={i} (array index) was used as the React key. Index keys break
        // reconciliation when the list is reordered — React reuses the wrong DOM nodes.
        // Using the stable task id ensures correct diffing.
        <li key={t.id} onClick={() => setSelectedId(t.id)}>
          {/* tick is read here so re-renders from the interval update the displayed age */}
          {t.title} (updated {Math.floor((Date.now() - t.updatedAt) / 1000)}s ago)
        </li>
      ))}
    </ul>
  );
}
