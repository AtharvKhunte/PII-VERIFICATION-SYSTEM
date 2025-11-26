import { useState } from "react";
import axios from "axios";
import Card from "../components/Card";
import LoadingSpinner from "../components/LoadingSpinner"; // keep if you have this component

export default function AdminPage() {
  const [file, setFile] = useState(null);
  const [suggested, setSuggested] = useState(null);
  const [tempFile, setTempFile] = useState(null);
  const [ocrSnippet, setOcrSnippet] = useState("");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [issued, setIssued] = useState(null);
  const [loading, setLoading] = useState(false);

  const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

  // Step 1: OCR Preview
  const handleOCRPreview = async (e) => {
    e.preventDefault();
    if (!file) return alert("Choose a file first!");
    setLoading(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await axios.post(`${backendUrl}/admin/ocr-preview`, form);
      setSuggested(res.data.suggested || {});
      setTempFile(res.data.tempFile);
      setOcrSnippet(res.data.ocrSnippet || "");
      setName(res.data.suggested?.name || "");
      setDob(res.data.suggested?.dob || "");
    } catch (err) {
      console.error(err);
      alert("OCR preview failed. Ensure Tesseract is installed & backend is running.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Finalize upload
  const handleFinalize = async (e) => {
    e.preventDefault();
    if (!tempFile) return alert("Run OCR preview first.");
    setLoading(true);
    try {
      const res = await axios.post(`${backendUrl}/admin/finalize`, { tempFile, name, dob });
      setIssued(res.data.record);
      setSuggested(null);
      setTempFile(null);
      setOcrSnippet("");
      setFile(null);
      setName("");
      setDob("");
      alert("Document issued successfully!");
    } catch (err) {
      console.error(err);
      alert("Finalize failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">Admin — OCR Issue PII</h2>

      <Card>
        <form onSubmit={handleOCRPreview} className="space-y-3">
          <input
            className="w-full"
            type="file"
            onChange={(e) => setFile(e.target.files[0])}
          />
          <button
            className="bg-accent text-white px-4 py-2 rounded"
            disabled={loading}
          >
            {loading ? "Processing..." : "Run OCR & Preview"}
          </button>
        </form>

        {suggested && (
          <div className="mt-6 space-y-4">
            <p className="text-slate-400 text-sm">
              OCR suggested values — please review before confirming:
            </p>
            <input
              className="w-full p-2 rounded bg-slate-900 border border-slate-700"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
            />
            <input
              className="w-full p-2 rounded bg-slate-900 border border-slate-700"
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
            />
            <div className="bg-slate-800 p-2 rounded text-xs text-slate-300 max-h-40 overflow-auto">
              <b>OCR snippet (truncated):</b>
              <pre>{ocrSnippet}</pre>
            </div>

            <button
              onClick={handleFinalize}
              className="bg-green-600 px-4 py-2 rounded text-white"
              disabled={loading}
            >
              {loading ? "Finalizing..." : "Confirm & Issue"}
            </button>
          </div>
        )}

        {loading && <LoadingSpinner />}

        {issued && (
          <div className="mt-6 p-3 rounded bg-slate-900 border border-slate-700">
            <p><b>Issued Successfully!</b></p>
            <p>CID: <span className="font-mono text-slate-300">{issued.cid}</span></p>
            <p>Hash: <span className="font-mono text-slate-300">{issued.hash}</span></p>
            <p>Name: {issued.name}</p>
            <p>DOB: {issued.dob}</p>
            <p>Age: {issued.age}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
