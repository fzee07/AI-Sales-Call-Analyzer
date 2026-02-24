// ============================================================
// Call Routes — Audio Upload & Call Management Endpoints
// ============================================================
//
// WHAT IS MULTER?
//   Multer is Express middleware for handling multipart/form-data,
//   which is the encoding type used for FILE UPLOADS. When a client
//   sends an audio file via a form or FormData API, multer:
//     1. Parses the multipart stream
//     2. Extracts the file
//     3. Makes it available as req.file (single) or req.files (multiple)
//
// STORAGE STRATEGIES:
//   multer.memoryStorage() → Stores file in RAM as a Buffer (req.file.buffer)
//   multer.diskStorage()   → Saves file to disk (req.file.path)
//
//   We use memoryStorage because:
//     - We only need the file temporarily (to send to Gemini)
//     - No cleanup needed (RAM is freed when request ends)
//     - Faster than writing to disk
//     - Suitable since our max file size is 25MB
//
//   For larger files (100MB+), diskStorage would be better to
//   avoid consuming too much server memory.
//
// ROUTE STRUCTURE:
//   router.use(protect) → ALL routes below this line require JWT auth.
//
//   POST /api/calls/     → Upload audio file + transcribe via Gemini
//   GET  /api/calls/     → List all calls for the authenticated user
//   GET  /api/calls/:id  → Get a specific call (with transcript)
//   DELETE /api/calls/:id → Delete a call record
//
// upload.single("audio"):
//   "audio" is the form field name the client must use.
//   In curl: curl -F "audio=@recording.mp3" ...
//   In JS:   formData.append("audio", fileInput.files[0])
//   .single() means we expect exactly ONE file per request.
// ============================================================

import { Router } from "express";
import multer from "multer";
import * as callController from "./call.controller";
import { protect } from "../../middlewares/auth";

const router = Router();

// 25MB max — Gemini can handle large audio files, but we set a
// reasonable limit to prevent abuse and memory exhaustion.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

// ── All routes below require authentication ──
router.use(protect);

router.post("/", upload.single("audio"), callController.uploadCall);
router.get("/", callController.getAllCalls);
router.get("/:id", callController.getCall);
router.delete("/:id", callController.deleteCall);

export default router;
