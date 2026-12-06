import React, { useState } from 'react';
import { LucideIcon } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackIcon: LucideIcon;
  fallbackLabel: string;
  tone?: 'green' | 'slate' | 'amber' | 'crimson' | 'blue';
}

const TONE_MAP = {
  green: 'bg-emerald-50 text-emerald-700',
  slate: 'bg-slate-100 text-slate-700',
  amber: 'bg-amber-50 text-amber-700',
  crimson: 'bg-red-50 text-red-700',
  blue: 'bg-sky-50 text-sky-700',
};

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-36 object-cover',
  fallbackIcon: Icon,
  fallbackLabel,
  tone = 'slate',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 ${TONE_MAP[tone]} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className="w-7 h-7 opacity-80" strokeWidth={1.75} />
        <span className="text-xs font-medium tracking-tight opacity-85 px-2 text-center truncate max-w-full">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
