import React from 'react';
import { cssUrl } from '../lib/utils.js';

export default function Cover({ src, size = 'md', className = '', children }) {
  const sizes = {
    xs: 'w-9 h-9 rounded-md',
    sm: 'w-12 h-12 rounded-md',
    md: 'w-full aspect-square rounded-xl',
    lg: 'w-56 h-56 rounded-xl'
  };
  const style = src ? { backgroundImage: cssUrl(src) } : {};
  return (
    <div
      className={`card-cover ${sizes[size]} ${src ? '' : 'placeholder-cover'} ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}
