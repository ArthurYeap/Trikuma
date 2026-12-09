import React from 'react';

interface SurfaceCardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  children,
  className = '',
  padding = 'md',
}) => {
  const paddingClass = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-7',
  }[padding];

  return (
    <div
      className={`bg-[#FFFDF9] border border-[#38302B]/10 rounded-xl ${paddingClass} ${className}`}
    >
      {children}
    </div>
  );
};
