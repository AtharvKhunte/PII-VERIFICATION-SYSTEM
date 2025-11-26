import React from "react";

export default function Card({ children, className = "" }) {
  return (
    <div className={`bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-sm ${className}`}>
      {children}
    </div>
  );
}
