import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import AdminPage from "./pages/AdminPage";
import UserPage from "./pages/UserPage";
import VerifyPage from "./pages/VerifyPage";

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-900 text-slate-200">
        <Navbar />
        <main className="max-w-6xl mx-auto px-4 py-10">
          <Routes>
            <Route path="/" element={<AdminPage />} />
            <Route path="/user" element={<UserPage />} />
            <Route path="/verify" element={<VerifyPage />} />
            {/* fallback */}
            <Route path="*" element={<div className="text-center py-20">Page not found</div>} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
