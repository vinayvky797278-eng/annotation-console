'use client';

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';

type StreamStatus = 'streaming' | 'done' | 'error';

const API_BASE = 'http://localhost:4000';

export function StreamedSummary({ taskId }: { taskId: string }) {
  const [markdown, setMarkdown]   = useState('');
  const [status, setStatus]       = useState<StreamStatus>('streaming');
  const [errorMsg, setErrorMsg]   = useState('');
  const abortRef                  = useRef<AbortController | null>(null);

  useEffect(() => {
    // Cancel any in-flight stream when taskId changes or component unmounts
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setMarkdown('');
    setStatus('streaming');
    setErrorMsg('');

    async function stream() {
      try {
        const res = await fetch(`${API_BASE}/api/tasks/${taskId}/summary`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (!res.body) throw new Error('no response body');

        const reader  = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer    = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // SSE frames are delimited by double newlines
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';   // keep incomplete last frame

          for (const frame of frames) {
            const lines = frame.split('\n');

            // Check for "event: done" line
            if (lines.some((l) => l === 'event: done')) {
              setStatus('done');
              return;
            }

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const raw = line.slice(6);
                try {
                  const chunk = JSON.parse(raw) as string;
                  setMarkdown((prev) => prev + chunk);
                } catch {
                  // Malformed data line — skip it
                }
              }
            }
          }
        }
        setStatus('done');
      } catch (err) {
        if ((err as Error).name === 'AbortError') return; // intentional cancel
        setStatus('error');
        setErrorMsg((err as Error).message);
      }
    }

    stream();

    return () => {
      controller.abort();
    };
  }, [taskId]);

  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
        AI Summary
        {status === 'streaming' && (
          <span className="ml-2 inline-block h-2 w-2 animate-pulse rounded-full bg-blue-500" />
        )}
      </h3>

      {status === 'error' && (
        <p className="text-sm text-red-600">Failed to load summary: {errorMsg}</p>
      )}

      {/* react-markdown never calls dangerouslySetInnerHTML.
          rehype-sanitize strips unsafe HTML/attributes at the AST level
          before anything reaches the DOM — the XSS payloads in the stream
          (onerror attrs, <script> tags) are removed here. */}
      {markdown && (
        <div className="prose prose-sm max-w-none text-gray-800">
          <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{markdown}</ReactMarkdown>
        </div>
      )}

      {!markdown && status === 'streaming' && (
        <p className="text-sm text-gray-400 italic">Loading summary…</p>
      )}
    </div>
  );
}
