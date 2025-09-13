import React from 'react';

// The className prop will control size (e.g., "w-24 h-24")
const LoaderIcon: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <div
      className={`animate-spin rounded-full border-4 border-slate-200/20 dark:border-slate-600/20 border-t-emerald-400 ${className}`}
      role="status"
    >
      <span className="sr-only">Loading...</span>
    </div>
  );
};

export default LoaderIcon;
