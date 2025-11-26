import { useState } from "react";
import axios from "axios";
import Card from "../components/Card";
import LoadingSpinner from "../components/LoadingSpinner";

export default function UserPage() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!file) return alert("Choose a file");
    setLoading(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const r = await axios.post(`${backendUrl}/user/verify`, form);
      setResult(r.data);
    } catch (err) {
      console.error(err);
      alert("Verification failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4">
      <h2 className="text-3xl font-bold mb-6 text-center text-slate-200">
        User — Verify & Generate QR
      </h2>

      <Card>
        <form onSubmit={handleVerify} className="space-y-4">
          <div className="flex items-center gap-4">
            <input
              type="file"
              onChange={(e) => setFile(e.target.files[0])}
              className="text-sm text-slate-300 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 w-full"
            />
            <button
              className="ml-auto bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded text-white transition-colors"
              disabled={loading}
            >
              {loading ? "Checking..." : "Verify & Generate QR"}
            </button>
          </div>
        </form>

        {loading && (
          <div className="mt-6 text-center text-slate-400">
            <LoadingSpinner /> Checking document...
          </div>
        )}

        {result && (
          <div className="mt-6 space-y-4">
            {result.valid ? (
              <>
                <div className="flex flex-col sm:flex-row gap-4 items-center">
                  <img
                    src={result.qrImage}
                    alt="QR"
                    className="w-40 h-40 bg-white p-2 rounded-lg shadow"
                  />
                  <div className="text-slate-300">
                    <div className="font-semibold text-lg">{result.name}</div>
                    <div className="text-slate-400 text-sm">
                      DOB: {result.dob}
                    </div>
                    <a
                      className="mt-3 inline-block bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
                      href={result.qrImage}
                      download="pii_qr.png"
                    >
                      Download QR
                    </a>
                  </div>
                </div>

                {/* ✅ Fixed Share Link Section */}
                <div className="mt-4 p-3 bg-slate-800 border border-slate-700 rounded-lg">
                  <h3 className="text-sm font-semibold text-slate-300 mb-1">
                    Share Link
                  </h3>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <a
                      href={result.verifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-400 break-all hover:underline text-sm"
                    >
                      {result.verifyUrl}
                    </a>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(result.verifyUrl);
                        alert("Link copied to clipboard!");
                      }}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-red-400 text-center font-medium">
                {result.message || "Invalid document"}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
