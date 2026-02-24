// ============================================================
// Call Controller — Handle Audio Upload & Call CRUD Requests
// ============================================================
//
// THIS IS THE ENTRY POINT FOR THE AI PIPELINE:
//   When a user uploads an audio file, the uploadCall controller
//   kicks off Step 1 of the 4-step AI pipeline:
//
//     uploadCall → callService.uploadAndTranscribe()
//       → Saves call record to DB (status: "transcribing")
//       → Sends audio to Gemini for transcription
//       → Updates call with transcript (status: "ready")
//       → Returns call metadata to the client
//
// FILE VALIDATION:
//   Before sending to the service, the controller validates:
//     1. A file was actually uploaded (req.file exists)
//     2. The file is an audio format we support
//
//   This prevents wasting Gemini API calls on invalid files.
//
// WHY req.user!._id (with the ! assertion)?
//   The protect middleware guarantees req.user exists (it returns 401
//   if not). TypeScript doesn't know this, so we use ! to tell it
//   "trust me, this is definitely defined here." In production code,
//   you might prefer a type guard, but since protect already handles
//   the undefined case, the assertion is safe.
//
// RESPONSE FORMAT:
//   All endpoints return a consistent JSON structure:
//     { success: boolean, message: string, data?: any }
//   This makes it easy for frontend code to handle responses
//   uniformly — check success, show message, use data.
// ============================================================

import { Response } from "express";
import * as callService from "./call.service";
import { AuthRequest } from "../../types";

export const uploadCall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // ── Validate file exists ──
    // If multer didn't find a file in the "audio" form field,
    // req.file will be undefined.
    if (!req.file) {
      res.status(400).json({ success: false, message: "Please upload an audio file" });
      return;
    }

    // ── Validate file type ──
    // MIME types for common audio formats:
    //   audio/mpeg   → MP3 files
    //   audio/wav    → WAV files (uncompressed, larger)
    //   audio/mp4    → M4A files (some systems report this)
    //   audio/m4a    → M4A files (alternative MIME)
    //   audio/x-m4a  → M4A files (yet another variant)
    //   audio/webm   → WebM audio (browser recordings)
    const allowedTypes = ["audio/mpeg", "audio/wav", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/webm"];
    if (!allowedTypes.includes(req.file.mimetype)) {
      res.status(400).json({ success: false, message: "Supported formats: MP3, WAV, M4A, WebM" });
      return;
    }

    // ── Delegate to service (Step 1 of AI pipeline) ──
    // req.file.buffer → The raw audio bytes (from memoryStorage)
    // req.file.originalname → "sales_call_jan15.mp3"
    // req.file.mimetype → "audio/mpeg"
    const call = await callService.uploadAndTranscribe(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      req.user!._id.toString()
    );

    // ── Return metadata (not the full transcript) ──
    // The transcript can be thousands of characters long.
    // For the upload response, we just return a summary.
    // The client can fetch the full transcript via GET /api/calls/:id.
    res.status(201).json({
      success: true,
      message: "Call uploaded and transcribed",
      data: {
        id: call._id,
        fileName: call.originalFileName,
        duration: call.duration,
        transcriptLength: call.transcript.length,
        status: call.status,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAllCalls = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const calls = await callService.getUserCalls(req.user!._id.toString());
    res.status(200).json({ success: true, count: calls.length, data: calls });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getCall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // req.params.id comes from the ":id" in the route path: GET /api/calls/:id
    const call = await callService.getCallById(req.params.id as string, req.user!._id.toString());
    res.status(200).json({ success: true, data: call });
  } catch (error: any) {
    const code = error.message === "Call not found" ? 404 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};

export const deleteCall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await callService.deleteCall(req.params.id as string, req.user!._id.toString());
    res.status(200).json({ success: true, message: "Call deleted" });
  } catch (error: any) {
    const code = error.message === "Call not found" ? 404 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};
