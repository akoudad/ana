import React, { useEffect, useState } from 'react';
import { Fingerprint, LockKeyhole } from 'lucide-react';
import { sha256 } from '../lib/utils.js';

const api = window.api;

export default function LockScreen({ lock, onUnlock }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [touchAvailable, setTouchAvailable] = useState(false);

  useEffect(() => {
    api.touchIdAvailable?.().then(setTouchAvailable).catch(() => setTouchAvailable(false));
  }, []);

  const unlockWithPin = async (e) => {
    e.preventDefault();
    setError('');
    const hash = await sha256(pin);
    if (hash === lock.pinHash) {
      setPin('');
      onUnlock();
    } else {
      setError('wrong code');
      setPin('');
    }
  };

  const unlockWithTouch = async () => {
    setError('');
    const ok = await api.promptTouchId?.('Unlock ANA');
    if (ok) onUnlock();
    else setError('Touch ID failed');
  };

  return (
    <div className="h-full bg-bg-0 flex items-center justify-center px-6">
      <div className="w-[360px] bg-bg-1 border border-line rounded-2xl p-6 shadow-pop">
        <div className="w-12 h-12 rounded-xl bg-bg-3 border border-line-2 flex items-center justify-center mb-5">
          <LockKeyhole size={22} />
        </div>
        <h1 className="text-[22px] font-semibold tracking-tight mb-1">ANA is locked</h1>
        <div className="text-[13px] text-ink-mute mb-5">Enter your code to unlock this session.</div>

        <form onSubmit={unlockWithPin} className="space-y-3">
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="code"
            className="w-full text-center text-[20px] tracking-[0.35em]"
          />
          {error && <div className="text-[12px] text-accent-danger">{error}</div>}
          <button type="submit" className="btn-primary w-full">unlock</button>
        </form>

        {lock.touchId && touchAvailable && (
          <button onClick={unlockWithTouch} className="btn w-full mt-3 inline-flex items-center justify-center gap-1.5">
            <Fingerprint size={15} /> use Touch ID
          </button>
        )}
      </div>
    </div>
  );
}
