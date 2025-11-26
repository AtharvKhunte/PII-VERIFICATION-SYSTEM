import { useEffect, useState } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import Card from "../components/Card";
import LoadingSpinner from "../components/LoadingSpinner";

export default function VerifyPage() {
  const [params] = useSearchParams();
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const cid = params.get("cid");
    const hash = params.get("hash");
    const backendUrl = import.meta.env.VITE_BACKEND_URL || "";

    if (cid && hash && backendUrl) {
      setLoading(true);
      axios
        .get(`${backendUrl}/verifyQR?cid=${encodeURIComponent(cid)}&hash=${encodeURIComponent(hash)}`)
        .then((r) => setRes(r.data))
        .catch(() => setRes({ valid: false, message: "Verification failed" }))
        .finally(() => setLoading(false));
    }
  }, [params]);

  return (
    <div className="max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-center mb-6">Verification Result</h2>

      <Card>
        {loading && (
          <div className="py-10 text-center">
            <LoadingSpinner />
            <div className="mt-3 text-slate-400">Checking document...</div>
          </div>
        )}

        {!loading && res && res.valid && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="text-3xl">✅</div>
              <div>
                <div className="text-xl font-semibold">Valid Document</div>
                <div className="text-sm text-slate-400">This document was issued by the admin.</div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900 p-3 rounded border border-slate-700">
                <div className="text-slate-400 text-xs">Name</div>
                <div className="text-white font-medium">{res.name}</div>
              </div>
              <div className="bg-slate-900 p-3 rounded border border-slate-700">
                <div className="text-slate-400 text-xs">Age</div>
                <div className="text-white font-medium">{res.age ?? "—"}</div>
              </div>
            </div>

            <div className="mt-4 text-sm text-slate-400">
              <div>Message: {res.message}</div>
            </div>
          </div>
        )}

        {!loading && res && !res.valid && (
          <div className="text-center py-8">
            <div className="text-4xl mb-2">❌</div>
            <div className="text-lg font-semibold text-red-400">Invalid Document</div>
            <div className="mt-2 text-slate-400">{res.message}</div>
          </div>
        )}

        {!loading && !res && (
          <div className="text-center py-8 text-slate-400">
            Open a verification link or scan a QR to view results.
          </div>
        )}
      </Card>
    </div>
  );
}
