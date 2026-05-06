import React, { useEffect, useRef, useState } from 'react';
import { toFileUrl } from '../lib/utils.js';
import { getAudio } from '../lib/audio.js';

// shared peak cache so re-mounting the same track does not re-decode.
const peaksCache = new Map(); // path -> { peaks: number[][], duration }

export default function Waveform({
  path,
  duration,
  currentTime,
  onSeek,
  fallbackProgress,
  onFallbackChange
}) {
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setErrored(false);

    if (!path || !containerRef.current) return;

    (async () => {
      try {
        const { default: WaveSurfer } = await import('wavesurfer.js');
        if (cancelled || !containerRef.current) return;

        // tear down previous instance
        if (wsRef.current) {
          try { wsRef.current.destroy(); } catch {}
          wsRef.current = null;
        }

        const cached = peaksCache.get(path);
        const audioEl = getAudio();

        const ws = WaveSurfer.create({
          container: containerRef.current,
          height: 38,
          waveColor: '#3a3a3a',
          progressColor: '#ffffff',
          cursorColor: 'transparent',
          barWidth: 2,
          barGap: 1,
          barRadius: 1,
          normalize: true,
          interact: true,
          // share existing <audio> so play/pause/seek stay in sync with store.
          media: audioEl,
          ...(cached ? { peaks: cached.peaks, duration: cached.duration } : {})
        });

        wsRef.current = ws;

        ws.on('ready', () => {
          if (cancelled) return;
          try {
            const peaks = ws.exportPeaks ? ws.exportPeaks() : null;
            const dur = ws.getDuration();
            if (peaks && dur) peaksCache.set(path, { peaks, duration: dur });
          } catch {}
          setReady(true);
        });

        ws.on('error', () => {
          if (cancelled) return;
          setErrored(true);
        });

        ws.on('interaction', (newTime) => {
          if (typeof newTime === 'number') onSeek?.(newTime);
        });

        // wavesurfer needs to load url to compute peaks (unless cached).
        if (!cached) await ws.load(toFileUrl(path));
      } catch (err) {
        console.error('waveform init failed', err);
        if (!cancelled) setErrored(true);
      }
    })();

    return () => {
      cancelled = true;
      if (wsRef.current) {
        try { wsRef.current.destroy(); } catch {}
        wsRef.current = null;
      }
    };
  }, [path]);

  if (errored) {
    // fallback: standard range slider
    return (
      <input
        type="range"
        min={0}
        max={duration || 1}
        step={0.01}
        value={Math.min(currentTime || 0, duration || 0)}
        onChange={onFallbackChange}
        className="slider slider-transport w-full"
        style={{ '--slider-progress': `${fallbackProgress || 0}%` }}
      />
    );
  }

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        className={`w-full transition-opacity ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
      {!ready && (
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.01}
          value={Math.min(currentTime || 0, duration || 0)}
          onChange={onFallbackChange}
          className="slider slider-transport w-full absolute inset-0"
          style={{ '--slider-progress': `${fallbackProgress || 0}%` }}
        />
      )}
    </div>
  );
}
