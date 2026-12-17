import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

// The news provider is fixed while the server runs, so it is asked once per page load.
let pending = null;

/** True when the server has no news API key and is serving sample articles. */
export function useDemoMode() {
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    pending ??= api.health().then((data) => Boolean(data?.demoMode));
    let active = true;
    pending
      .then((value) => active && setDemoMode(value))
      .catch(() => {
        pending = null;
      });
    return () => {
      active = false;
    };
  }, []);

  return demoMode;
}
