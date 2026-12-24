import { useEffect, useState } from "react";

// Opening the picker should work without knowing anyone's Chat handle.
// Delay only typed queries, and never let a late page replace a newer search.
export function useStaffSearch({ open, username, query, searchUsers, debounceMs }) {
  const term = query.trim().toLowerCase();
  const key = JSON.stringify([username, term]);
  const [page, setPage] = useState(null);
  const [request, setRequest] = useState(null);
  const cursor = request?.key === key ? request.cursor : "";

  useEffect(() => {
    if (!open) {
      setPage(null);
      setRequest(null);
      return;
    }
    if (request && request.key !== key) { setRequest(null); return; }
    const controller = new AbortController();
    const { signal } = controller;
    setPage(prev => ({ key, users: prev?.key === key && cursor ? prev.users : [], loading: true }));
    const timer = setTimeout(async () => {
      try {
        const res = await searchUsers({ exclude: username, query: term, directory: true, cursor, signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Could not load team members. Try again.");
        if (signal.aborted) return;
        setPage(prev => {
          const rows = new Map((prev?.users || []).map(person => [person.username, person]));
          for (const person of data.users || []) {
            if (person.username && person.username !== username) rows.set(person.username, person);
          }
          return { key, users: [...rows.values()], nextCursor: data.nextCursor };
        });
      } catch (error) {
        if (!signal.aborted) setPage(prev => ({ ...prev, error: error.message, loading: false }));
      }
    }, term && !cursor ? debounceMs : 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [open, key, username, term, request, cursor, debounceMs, searchUsers]);

  const current = page?.key === key ? page : null;
  return {
    users: current?.users || [],
    loading: open && (!current || !!current.loading),
    error: current?.error,
    more: current?.nextCursor || current?.error
      ? () => setRequest({ key, cursor: current.error ? cursor : current.nextCursor })
      : null,
  };
}
