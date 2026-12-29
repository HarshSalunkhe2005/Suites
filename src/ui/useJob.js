import { useCallback, useEffect, useRef, useState } from 'react';
import { userMessage } from '../engine/errors';

/** One running job, its progress and its result. Frees old downloads. */
export function useJob() {
  const [state, setState] = useState({ busy: false, progress: 0, error: '', result: null });
  const latest = useRef(0);
  const url = useRef('');

  const release = () => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = '';
  };

  const reset = useCallback(() => {
    latest.current++;
    release();
    setState({ busy: false, progress: 0, error: '', result: null });
  }, []);

  useEffect(() => () => {
    latest.current++;
    release();
  }, []);

  const start = useCallback(async (work) => {
    const id = ++latest.current;
    const current = () => id === latest.current;
    release();
    setState({ busy: true, progress: 0, error: '', result: null });
    try {
      const result = await work((progress) => current() && setState((s) => ({ ...s, progress })));
      if (!current()) return;
      url.current = URL.createObjectURL(result.blob);
      setState({ busy: false, progress: 1, error: '', result: { ...result, url: url.current } });
    } catch (error) {
      if (error?.name !== 'ToolError') console.error(error);
      if (current()) setState({ busy: false, progress: 0, error: userMessage(error), result: null });
    }
  }, []);

  return { ...state, start, reset };
}
