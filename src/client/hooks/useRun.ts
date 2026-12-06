import { useCallback, useEffect, useState } from 'react';
import type { RunState } from '../../shared/protocol';
import { fetchState } from '../lib/api';

export const useRun = () => {
  const [state, setState] = useState<RunState | undefined>();
  const [error, setError] = useState<string | undefined>();

  const load = useCallback(async () => {
    setError(undefined);
    const res = await fetchState();
    if (res.ok) setState(res.data);
    else setError(res.message);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { state, setState, error, reload: load };
};