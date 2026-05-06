import React, { useEffect, useState } from 'react';
import { useStore } from '../lib/store.js';
import { AUDIO_EXTS, IMAGE_EXTS } from '../lib/constants.js';
import { fileExt } from '../lib/utils.js';

const api = window.api;

export default function DropZone({ onAudio, onImage, projectId }) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    let depth = 0;
    const onEnter = (e) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      depth++;
      setActive(true);
    };
    const onOver = (e) => {
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      e.preventDefault();
    };
    const onLeave = () => {
      depth--;
      if (depth <= 0) { depth = 0; setActive(false); }
    };
    const onDrop = async (e) => {
      e.preventDefault();
      depth = 0;
      setActive(false);
      const files = Array.from(e.dataTransfer?.files || []);
      const audio = [], img = [];
      for (const f of files) {
        const ext = fileExt(f.name);
        if (IMAGE_EXTS.includes(ext) || (f.type || '').startsWith('image/')) img.push(f);
        else if (AUDIO_EXTS.includes(ext) || (f.type || '').startsWith('audio/')) audio.push(f);
        else audio.push(f);
      }
      try {
        if (img.length && onImage) await onImage(img);
        if (audio.length && onAudio) await onAudio(audio);
      } catch (err) {
        console.error('drop failed', err);
        alert('drop failed: ' + (err?.message || err));
      }
    };

    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [onAudio, onImage, projectId]);

  if (!active) return null;
  return (
    <div className="fixed inset-0 z-[300] bg-black/85 border-2 border-dashed border-white pointer-events-none flex items-center justify-center">
      <div className="text-white text-xl font-medium tracking-wide">drop to import</div>
    </div>
  );
}
