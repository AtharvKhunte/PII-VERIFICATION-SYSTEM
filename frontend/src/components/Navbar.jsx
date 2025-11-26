import React from "react";
import DarkToggle from "./DarkToggle";

export default function Navbar() {
  return (
    <header className="w-full border-b border-slate-700 bg-slate-800/60 backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-gradient-to-br from-accent to-purple-500 flex items-center justify-center text-white font-bold shadow">
            P
          </div>
          <div>
            <div className="text-lg font-semibold">PII Verification System</div>
            <div className="text-xs text-slate-400">Secure PII Card & QR verification</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <nav className="hidden md:flex gap-4 text-slate-300">
            <a className="hover:text-white" href="/">Admin</a>
            <a className="hover:text-white" href="/user">User</a>
            <a className="hover:text-white" href="/verify">Verify</a>
          </nav>
          <DarkToggle />
        </div>
      </div>
    </header>
  );
}
