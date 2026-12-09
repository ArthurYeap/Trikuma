import React, { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';

interface EventThumbnailProps {
  src?: string;
  alt: string;
  title: string;
  className?: string;
}

export const EventThumbnail: React.FC<EventThumbnailProps> = ({
  src,
  alt,
  title,
  className = 'w-16 h-12 rounded-lg',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        className={`bg-[#E8D8C8]/65 border border-[#38302B]/10 flex items-center justify-center text-[#8B5E46] shrink-0 ${className}`}
        aria-label={title}
      >
        <CalendarDays className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-cover shrink-0 bg-[#E8D8C8]/40 border border-[#38302B]/10 ${className}`}
    />
  );
};
