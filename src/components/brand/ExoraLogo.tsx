import React from 'react';

interface ExoraLogoProps {
  size?: number;
  className?: string;
}

export const ExoraLogo: React.FC<ExoraLogoProps> = ({ size = 28, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="EXORA Logo"
    >
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="14"
        className="fill-slate-900 dark:fill-slate-100"
      />
      <path
        d="M19 19L30.5 32L19 45"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-white dark:text-slate-900"
      />
      <path
        d="M45 19L33.5 32L45 45"
        stroke="var(--exora-accent, #2563eb)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="3" fill="var(--exora-accent, #2563eb)" />
    </svg>
  );
};
