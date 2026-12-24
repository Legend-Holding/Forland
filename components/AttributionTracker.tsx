'use client';

import { useEffect } from 'react';
import { captureAttribution } from '@/lib/lead-attribution';

/** Captures campaign / referrer data on landing. Renders nothing. */
export default function AttributionTracker() {
  useEffect(() => {
    captureAttribution();
  }, []);
  return null;
}
