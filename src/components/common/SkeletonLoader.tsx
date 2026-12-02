import React from 'react';

export const SkeletonLoader: React.FC = () => (
  <div className="space-y-4 animate-pulse">
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="h-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
    </div>
  </div>
);
