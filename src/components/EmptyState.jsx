import React from 'react';

export default function EmptyState({ icon, title, hint, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      {icon && <div className="text-ink-mute mb-4">{icon}</div>}
      <div className="text-ink text-lg font-semibold mb-1">{title}</div>
      {hint && <div className="text-ink-mute text-sm max-w-sm">{hint}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
