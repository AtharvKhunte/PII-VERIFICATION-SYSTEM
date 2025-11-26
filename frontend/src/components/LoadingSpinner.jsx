import React from "react";

export default function LoadingSpinner({ size = 6 }) {
  return (
    <div className="flex items-center justify-center">
      <div
        className={`animate-spin rounded-full border-4 border-t-transparent border-slate-400 w-${size} h-${size}`}
        style={{ width: `${size * 4}px`, height: `${size * 4}px` }}
      />
    </div>
  );
}
