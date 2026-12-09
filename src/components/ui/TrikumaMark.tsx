import React from 'react';

interface TrikumaMarkProps {
  className?: string;
}

export const TrikumaMark: React.FC<TrikumaMarkProps> = ({ className = 'w-7 h-7' }) => {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#C9785D" />
      <path
        d="M9 21.5C9 17.3579 12.134 14 16 14C19.866 14 23 17.3579 23 21.5"
        stroke="#FAF5EF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M12.5 21.5C12.5 19.2909 14.067 17.5 16 17.5C17.933 17.5 19.5 19.2909 19.5 21.5"
        stroke="#E8D8C8"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="10.25" r="2" fill="#FAF5EF" />
    </svg>
  );
};
