import { useEffect, useState } from 'react';

export function useObjectUrl(file) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(file);
    // The URL is an outside resource tied to this effect's lifetime.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}
