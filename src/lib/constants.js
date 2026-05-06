export const PROJECT_TYPES = [
  { value: 'single', label: 'Single' },
  { value: 'ep', label: 'EP' },
  { value: 'album', label: 'Album' },
  { value: 'mixtape', label: 'Mixtape' },
  { value: 'beatpack', label: 'Beat Pack' }
];

export const STATUSES = [
  { value: 'idea', label: 'Idea', color: '#8a8a8a' },
  { value: 'writing', label: 'Writing', color: '#b58cff' },
  { value: 'recording', label: 'Recording', color: '#ff8c5a' },
  { value: 'mixing', label: 'Mixing', color: '#5ab8ff' },
  { value: 'mastering', label: 'Mastering', color: '#ffd56a' },
  { value: 'ready', label: 'Ready', color: '#6cf09a' },
  { value: 'released', label: 'Released', color: '#d4b265' },
  { value: 'archived', label: 'Archived', color: '#5c5c5c' }
];

export const AUDIO_EXTS = ['mp3', 'wav', 'm4a', 'flac', 'aif', 'aiff', 'ogg', 'opus'];
export const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'heic'];

export const KEYS = [
  'C', 'C#/Db', 'D', 'D#/Eb', 'E', 'F', 'F#/Gb', 'G', 'G#/Ab', 'A', 'A#/Bb', 'B',
  'Cm', 'C#m/Dbm', 'Dm', 'D#m/Ebm', 'Em', 'Fm', 'F#m/Gbm', 'Gm', 'G#m/Abm', 'Am', 'A#m/Bbm', 'Bm'
];

export const NOTE_FIELDS = [
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'mix', label: 'Mix Notes' },
  { id: 'recording', label: 'Recording Notes' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'todo', label: 'To-do' },
  { id: 'feedback', label: 'Feedback' }
];

export const labelOf = (list, value) => list.find(x => x.value === value)?.label || value;
export const colorOf = (list, value) => list.find(x => x.value === value)?.color || '#8a8a8a';
