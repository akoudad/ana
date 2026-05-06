import React, { useEffect, useState } from 'react';
import { Download, Fingerprint, FolderOpen, LockKeyhole, Upload } from 'lucide-react';
import Topbar from '../components/Topbar.jsx';
import Modal from '../components/Modal.jsx';
import { useStore } from '../lib/store.js';
import { sha256 } from '../lib/utils.js';

const api = window.api;

export default function Settings({ onAdd, onProfile }) {
  const lib = useStore(s => s.lib);
  const updateSettings = useStore(s => s.updateSettings);
  const updateLock = useStore(s => s.updateLock);
  const exportBackup = useStore(s => s.exportBackup);
  const importBackup = useStore(s => s.importBackup);

  const [userData, setUserData] = useState('');
  const [touchAvailable, setTouchAvailable] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [codePatch, setCodePatch] = useState({});

  useEffect(() => {
    api.userData().then(setUserData).catch(() => {});
    api.touchIdAvailable?.().then(setTouchAvailable).catch(() => setTouchAvailable(false));
  }, []);

  const lock = lib.settings.lock || {};

  const closeCodeModal = () => {
    setCodeModalOpen(false);
    setCode('');
    setConfirmCode('');
    setCodeError('');
    setCodePatch({});
  };

  const openCodeModal = (patch = {}) => {
    setCodeModalOpen(true);
    setCode('');
    setConfirmCode('');
    setCodeError('');
    setCodePatch(patch);
  };

  const submitCode = async () => {
    const trimmedCode = code.trim();
    if (trimmedCode.length < 4) {
      setCodeError('Use at least 4 characters.');
      return;
    }
    if (trimmedCode !== confirmCode.trim()) {
      setCodeError('Codes did not match.');
      return;
    }

    const pinHash = await sha256(trimmedCode);
    updateLock({
      enabled: codePatch.enabled ?? lock.enabled ?? false,
      touchId: codePatch.touchId ?? lock.touchId ?? false,
      pinHash
    });
    closeCodeModal();
  };

  const toggleLock = (enabled) => {
    if (enabled && !lock.pinHash) {
      openCodeModal({ enabled: true, touchId: lock.touchId || false });
      return;
    }
    updateLock({ enabled });
  };

  const toggleTouchId = (enabled) => {
    if (!touchAvailable) return;
    if (enabled && !lock.pinHash) {
      openCodeModal({ enabled: true, touchId: true });
      return;
    }
    updateLock({ enabled: enabled ? true : lock.enabled, touchId: enabled });
  };

  const removeLock = () => {
    updateLock({ enabled: false, pinHash: '', touchId: false });
  };

  const confirmImportBackup = async () => {
    const ok = await api.confirm({
      message: 'replace your current library with the imported backup?',
      detail: 'this overwrites ANA metadata. referenced audio files on disk are not deleted.',
      confirmLabel: 'import backup'
    });
    if (ok) await importBackup();
  };

  return (
    <>
      <Topbar title="[Settings]" onAdd={onAdd} onProfile={onProfile} showSearch={false} />
      <div className="flex-1 overflow-y-auto px-8 py-6 pb-32">
        <div className="max-w-xl space-y-6">
          <Section title="Library">
            <Field label="Library name (shown in title bar)">
              <input
                value={lib.settings.libraryName || ''}
                onChange={(e) => updateSettings({ libraryName: e.target.value })}
                placeholder="ANA"
              />
            </Field>
            <Field label="Your handle (shown on cards)">
              <input
                value={lib.settings.handle || ''}
                onChange={(e) => updateSettings({ handle: e.target.value })}
                placeholder="your name"
              />
            </Field>
          </Section>

          <Section title="Backup">
            <div className="text-ink-dim text-[13px] mb-3">
              all metadata is stored locally as JSON. audio versions imported through file picker stay in their original folders and are referenced by path.
            </div>
            <div className="flex gap-2">
              <button onClick={exportBackup} className="btn inline-flex items-center gap-1.5">
                <Download size={14} /> export backup
              </button>
              <button onClick={confirmImportBackup} className="btn inline-flex items-center gap-1.5">
                <Upload size={14} /> import backup
              </button>
            </div>
          </Section>

          <Section title="Security">
            <div className="text-ink-dim text-[13px] mb-3">
              lock ANA after the app is closed. the current open session stays unlocked until you quit and relaunch.
            </div>

            <label className="flex items-center justify-between gap-4 bg-bg-2 border border-line rounded-lg px-3 py-2">
              <span className="inline-flex items-center gap-2 text-[13px]">
                <LockKeyhole size={15} /> require code on launch
              </span>
              <input
                type="checkbox"
                checked={!!lock.enabled}
                onChange={(e) => toggleLock(e.target.checked)}
                className="accent-white"
              />
            </label>

            <div className="flex gap-2">
              <button
                onClick={() => openCodeModal({ enabled: lock.enabled ?? false, touchId: lock.touchId ?? false })}
                className="btn"
              >
                {lock.pinHash ? 'change code' : 'set code'}
              </button>
              {lock.pinHash && (
                <button onClick={removeLock} className="btn-danger">
                  remove lock
                </button>
              )}
            </div>

            <label className={`flex items-center justify-between gap-4 bg-bg-2 border border-line rounded-lg px-3 py-2 ${!touchAvailable ? 'opacity-50' : ''}`}>
              <span className="inline-flex items-center gap-2 text-[13px]">
                <Fingerprint size={15} /> allow Touch ID
              </span>
              <input
                type="checkbox"
                checked={!!lock.touchId}
                disabled={!touchAvailable}
                onChange={(e) => toggleTouchId(e.target.checked)}
                className="accent-white"
              />
            </label>

            {!touchAvailable && (
              <div className="text-[11px] text-ink-mute">Touch ID is only available on supported Macs.</div>
            )}
            {touchAvailable && !lock.pinHash && (
              <div className="text-[11px] text-ink-mute">Set a code once and ANA can use that code or Touch ID on launch.</div>
            )}
          </Section>

          <Section title="Local storage">
            <div className="text-ink-dim text-[13px]">
              ANA library metadata and managed cover images live here:
            </div>
            <div className="font-mono text-[11px] text-ink-mute break-all bg-bg-2 border border-line rounded-lg px-3 py-2">
              {userData || 'loading…'}
            </div>
            <button
              onClick={() => userData && api.revealFile(userData)}
              className="btn inline-flex items-center gap-1.5"
              disabled={!userData}
            >
              <FolderOpen size={14} /> reveal storage
            </button>
          </Section>

          <Section title="About">
            <div className="text-ink-dim text-[13px] space-y-1">
              <div>ANA — local-first music studio organizer</div>
              <div className="font-mono text-[11px] text-ink-mute">v0.1.0 · single user · offline · {lib.projects.length} projects</div>
            </div>
          </Section>
        </div>
      </div>

      <Modal
        open={codeModalOpen}
        onClose={closeCodeModal}
        title={lock.pinHash ? 'Change ANA code' : 'Set ANA code'}
        width="w-[420px]"
        footer={
          <>
            <button onClick={closeCodeModal} className="btn">cancel</button>
            <button onClick={submitCode} className="btn-primary" disabled={!code.trim() || !confirmCode.trim()}>
              save
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Code">
            <input
              autoFocus
              type="password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && code.trim() && confirmCode.trim()) submitCode();
              }}
              placeholder="at least 4 characters"
              className="w-full"
            />
          </Field>
          <Field label="Confirm code">
            <input
              type="password"
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && code.trim() && confirmCode.trim()) submitCode();
              }}
              placeholder="repeat code"
              className="w-full"
            />
          </Field>
          {codeError && <div className="text-[12px] text-accent-danger">{codeError}</div>}
        </div>
      </Modal>
    </>
  );
}

function Section({ title, children }) {
  return (
    <div className="bg-bg-1 border border-line rounded-xl p-5">
      <h3 className="text-[14px] font-semibold mb-4">{title}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <div className="text-[11px] uppercase tracking-wider text-ink-mute mb-1.5 font-semibold">{label}</div>
      {children}
    </label>
  );
}
