// backend/server.js
import express from "express";
import multer from "multer";
import fs from "fs";
import crypto from "crypto";
import axios from "axios";
import QRCode from "qrcode";
import cors from "cors";
import dotenv from "dotenv";
import FormData from "form-data";
import tesseract from "node-tesseract-ocr";
import sharp from "sharp";
import path from "path";

dotenv.config();

const app = express();

// CORS: allow localhost + trycloudflare tunnels
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        origin.includes("localhost") ||
        origin.includes("127.0.0.1") ||
        origin.includes("trycloudflare.com")
      ) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

const upload = multer({ dest: "uploads/" });
const ISSUED_DOCS_FILE = "issuedDocs.json";

const rawFrontendUrl = process.env.FRONTEND_URL || "http://localhost:5174";
// trim spaces and remove trailing slashes
const FRONTEND_URL = rawFrontendUrl.trim().replace(/\/+$/, "");

const PINATA_API_KEY = process.env.PINATA_API_KEY;
const PINATA_SECRET_KEY = process.env.PINATA_SECRET_KEY;

// ========================
// Helper functions
// ========================
function loadIssuedDocs() {
  if (!fs.existsSync(ISSUED_DOCS_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(ISSUED_DOCS_FILE));
  } catch {
    return [];
  }
}

function saveIssuedDocs(data) {
  fs.writeFileSync(ISSUED_DOCS_FILE, JSON.stringify(data, null, 2));
}

function calculateHash(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(fileBuffer).digest("hex");
}

// Upload to Pinata
async function uploadToPinata(filePath, fileName) {
  const url = "https://api.pinata.cloud/pinning/pinFileToIPFS";
  const data = new FormData();
  data.append("file", fs.createReadStream(filePath), { filename: fileName });

  const res = await axios.post(url, data, {
    maxBodyLength: "Infinity",
    headers: {
      ...data.getHeaders(),
      pinata_api_key: PINATA_API_KEY,
      pinata_secret_api_key: PINATA_SECRET_KEY,
    },
  });
  return res.data; // { IpfsHash, ... }
}

// OCR helpers
async function preprocessImage(inputPath, outPath) {
  try {
    await sharp(inputPath)
      .grayscale()
      .resize({ width: 1200, withoutEnlargement: true })
      .normalise()
      .toFile(outPath);
    return outPath;
  } catch (err) {
    console.warn("sharp preprocess failed:", err.message || err);
    return inputPath;
  }
}

async function runTesseract(filePath) {
  const config = { lang: "eng", oem: 1, psm: 3 };
  try {
    const text = await tesseract.recognize(filePath, config);
    return text;
  } catch (e) {
    console.warn("Tesseract error:", e.message || e);
    return "";
  }
}

function parseDOBFromText(text) {
  if (!text) return null;
  const t = text.replace(/\r/g, " ").replace(/\n/g, " ").replace(/\s+/g, " ");
  const patterns = [
    /\b([0-3]?\d)[\/\-]([0-1]?\d)[\/\-](\d{4})\b/, // dd/mm/yyyy or dd-mm-yyyy
    /\b(\d{4})[\/\-]([0-1]?\d)[\/\-]([0-3]?\d)\b/, // yyyy-mm-dd
    /\b([A-Za-z]{3,9})\s+([0-3]?\d)[,]?\s+(\d{4})\b/, // Month dd, yyyy
    /\b([0-3]?\d)\s+([A-Za-z]{3,9})\s+(\d{4})\b/, // dd Month yyyy
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) {
      try {
        let year, month, day;
        if (re === patterns[0]) {
          day = m[1];
          month = m[2];
          year = m[3];
        } else if (re === patterns[1]) {
          year = m[1];
          month = m[2];
          day = m[3];
        } else if (re === patterns[2]) {
          month = m[1];
          day = m[2];
          year = m[3];
        } else if (re === patterns[3]) {
          day = m[1];
          month = m[2];
          year = m[3];
        }

        if (isNaN(month)) {
          const months = {
            january: 1,
            february: 2,
            march: 3,
            april: 4,
            may: 5,
            june: 6,
            july: 7,
            august: 8,
            september: 9,
            october: 10,
            november: 11,
            december: 12,
          };
          const key = String(month).toLowerCase().slice(0, 3);
          month = months[key] || 1;
        }

        const dob = new Date(Number(year), Number(month) - 1, Number(day));
        if (!isNaN(dob.getTime())) return dob.toISOString().slice(0, 10);
      } catch (_) {
        continue;
      }
    }
  }
  return null;
}

function parseNameFromText(text) {
  if (!text) return null;
  const nameMatch = text.match(
    /(?:Name|NAME|Full Name|Given Name|Surname)\s*[:\-]?\s*([A-Za-z ,.'-]{3,80})/i
  );
  if (nameMatch) return nameMatch[1].trim();

  const lines = text
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines.slice(0, 20)) {
    if (line.length < 120 && /^[A-Z][a-z]+ [A-Z][a-z]+/.test(line)) return line;
  }
  return null;
}

function computeAgeFromDOB(dobISO) {
  if (!dobISO) return null;
  const dob = new Date(dobISO);
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  if (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate())) age--;
  return age;
}

/* =========================================================================
   1) /admin/upload - manual mode (no OCR)
   ========================================================================= */
app.post("/admin/upload", upload.single("file"), async (req, res) => {
  try {
    const { name, dob } = req.body;
    if (!req.file)
      return res
        .status(400)
        .json({ success: false, message: "No file uploaded" });

    const hash = calculateHash(req.file.path);
    const pinataResp = await uploadToPinata(
      req.file.path,
      req.file.originalname
    );
    const cid = pinataResp.IpfsHash;

    const issuedDocs = loadIssuedDocs();
    const record = {
      hash,
      cid,
      name: name || "—",
      dob: dob || null,
      age: dob ? computeAgeFromDOB(dob) : null,
      fileName: req.file.originalname,
      issuedAt: new Date().toISOString(),
    };
    issuedDocs.push(record);
    saveIssuedDocs(issuedDocs);

    fs.unlinkSync(req.file.path);
    return res.json({ success: true, cid, hash, record });
  } catch (err) {
    console.error("admin/upload error:", err.message || err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/* =========================================================================
   2) /user/verify - user uploads doc, we check hash & generate QR
   ========================================================================= */
app.post("/user/verify", upload.single("file"), async (req, res) => {
  try {
    if (!req.file)
      return res
        .status(400)
        .json({ success: false, message: "No file uploaded" });

    const hash = calculateHash(req.file.path);
    const issuedDocs = loadIssuedDocs();
    const match = issuedDocs.find((d) => d.hash === hash);

    fs.unlinkSync(req.file.path);
    if (!match)
      return res.json({
        valid: false,
        message: "Document not issued by admin",
      });

    const verifyUrl = `${FRONTEND_URL}/verify?cid=${match.cid}&hash=${match.hash}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl);

    return res.json({
      valid: true,
      name: match.name,
      dob: match.dob,
      age: match.age ?? (match.dob ? computeAgeFromDOB(match.dob) : null),
      cid: match.cid,
      hash: match.hash,
      qrImage: qrDataUrl,
      verifyUrl,
    });
  } catch (err) {
    console.error("user/verify error:", err.message || err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/* =========================================================================
   3) /verifyQR - called by /verify page (QR or link)
   ========================================================================= */
app.get("/verifyQR", async (req, res) => {
  try {
    const { cid, hash } = req.query;
    if (!cid || !hash) {
      return res.json({ valid: false, message: "cid & hash required" });
    }

    // 1) Check local issuedDocs first
    const issuedDocs = loadIssuedDocs();
    const match = issuedDocs.find((d) => d.cid === cid && d.hash === hash);

    if (!match) {
      return res.json({
        valid: false,
        message: "❌ This document is not issued by the system.",
      });
    }

    // 2) Try to verify using IPFS gateways (non-blocking if they fail)
    const gateways = [
      `https://gateway.pinata.cloud/ipfs/${cid}`,
      `https://cloudflare-ipfs.com/ipfs/${cid}`,
      `https://ipfs.io/ipfs/${cid}`,
    ];

    let remoteValid = false;
    for (const url of gateways) {
      try {
        const response = await axios.get(url, {
          responseType: "arraybuffer",
          timeout: 10000,
          validateStatus: () => true,
        });

        if (response.status === 200) {
          const fileBuffer = Buffer.from(response.data);
          const calcHash = crypto
            .createHash("sha256")
            .update(fileBuffer)
            .digest("hex");

          if (calcHash === hash) {
            remoteValid = true;
            break;
          }
        }
      } catch (e) {
        console.warn("IPFS gateway error for", url, ":", e.message || e);
        continue; // try next gateway
      }
    }

    const age =
      match.age ?? (match.dob ? computeAgeFromDOB(match.dob) : null);

    return res.json({
      valid: true,
      name: match.name,
      dob: match.dob,
      age,
      message: remoteValid
        ? "✅ Verified using IPFS (hash match)."
        : "⚠ Verified from local record (IPFS gateway unavailable or slow).",
    });
  } catch (err) {
    console.error("verifyQR error:", err.message || err);
    return res.json({
      valid: false,
      message: "Internal server error during verification",
    });
  }
});

/* =========================================================================
   4) OCR endpoints
   ========================================================================= */

// OCR preview - upload and get suggested name/dob (temp file stored in uploads/)
app.post("/admin/ocr-preview", upload.single("file"), async (req, res) => {
  try {
    if (!req.file)
      return res
        .status(400)
        .json({ success: false, message: "No file uploaded" });

    const tempPath = req.file.path; // e.g. uploads/<id>
    let processedPath = tempPath;

    const originalName = req.file.originalname || "";
    const ext = (originalName.split(".").pop() || "").toLowerCase();
    const imageExts = [
      "jpg",
      "jpeg",
      "png",
      "webp",
      "bmp",
      "tif",
      "tiff",
    ];
    const isImage = imageExts.includes(ext);

    if (isImage) {
      const prePath = tempPath + "_pre.png";
      processedPath = await preprocessImage(tempPath, prePath);
    } else {
      console.warn(
        "Uploaded file is not a typical image type (extension:",
        ext,
        ") - trying OCR on original file"
      );
    }

    const ocrText = await runTesseract(processedPath).catch(() => "");
    const suggestedDob = parseDOBFromText(ocrText);
    const suggestedName = parseNameFromText(ocrText);

    return res.json({
      success: true,
      suggested: { name: suggestedName || "", dob: suggestedDob || "" },
      ocrSnippet: (ocrText || "").slice(0, 2000),
      tempFile: req.file.filename, // this is the multer filename (in uploads/)
    });
  } catch (err) {
    console.error("ocr-preview error:", err.message || err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Finalize - given tempFile + name + dob -> compute hash, push to pinata, save record
app.post("/admin/finalize", async (req, res) => {
  try {
    const { tempFile, name, dob } = req.body;
    if (!tempFile)
      return res
        .status(400)
        .json({ success: false, message: "tempFile required" });

    const filePath = path.join("uploads", tempFile);
    if (!fs.existsSync(filePath))
      return res
        .status(400)
        .json({ success: false, message: "temp file not found" });

    const hash = calculateHash(filePath);
    const pinataResp = await uploadToPinata(
      filePath,
      path.basename(filePath)
    );
    const cid = pinataResp.IpfsHash;

    const issuedDocs = loadIssuedDocs();
    const record = {
      hash,
      cid,
      name: name || "—",
      dob: dob || null,
      age: dob ? computeAgeFromDOB(dob) : null,
      fileName: path.basename(filePath),
      issuedAt: new Date().toISOString(),
    };
    issuedDocs.push(record);
    saveIssuedDocs(issuedDocs);

    // delete temp file
    fs.unlinkSync(filePath);

    return res.json({ success: true, record });
  } catch (err) {
    console.error("finalize error:", err.message || err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/* =========================================================================
   Start server
   ========================================================================= */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`✅ Backend running on http://localhost:${PORT}`)
);
