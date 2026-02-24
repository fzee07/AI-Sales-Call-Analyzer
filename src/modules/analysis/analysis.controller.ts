// ============================================================
// Analysis Controller — Trigger AI Pipeline & Serve Results
// ============================================================
//
// THE MOST IMPORTANT ENDPOINT: POST /api/analyses/
//   This is the "analyze" button. When called with a callId:
//     1. Controller validates the callId exists in the request body
//     2. Delegates to analysisService.analyzeCall()
//     3. The service runs Steps 2, 3, 4 of the AI pipeline
//     4. Controller returns a summary of the analysis
//
//   This is a SYNCHRONOUS pipeline — the client waits for all 3
//   Gemini calls to complete before getting a response. For a
//   production app, you might use a job queue (Bull, BullMQ) to
//   process analyses in the background and notify via WebSocket.
//
// RESPONSE DESIGN:
//   The analyzeCall response returns a SUMMARY, not the full analysis:
//     - totalScore: The headline number (72/100)
//     - overallSentiment: Quick mood indicator
//     - objectionsFound: Count of objections detected
//     - segmentsAnalyzed: Count of call phases identified
//     - followUpEmailSubject: Preview of the generated email
//
//   The client can fetch the full detailed analysis separately
//   via GET /api/analyses/:id. This pattern avoids sending huge
//   payloads when the client might only need a quick overview.
// ============================================================

import { Response } from "express";
import * as analysisService from "./analysis.service";
import { AuthRequest } from "../../types";

export const analyzeCall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // ── Validate input ──
    // The client sends { "callId": "64a..." } in the request body.
    // We need this to know WHICH call to analyze.
    const { callId } = req.body;
    if (!callId) {
      res.status(400).json({ success: false, message: "Please provide callId" });
      return;
    }

    // ── Run the 3-step AI pipeline ──
    // This single call triggers Steps 2, 3, and 4 sequentially.
    // It can take 10-30 seconds depending on transcript length
    // and Gemini's response time.
    const analysis = await analysisService.analyzeCall(callId, req.user!._id.toString());

    // ── Return analysis summary ──
    res.status(201).json({
      success: true,
      message: "Call analyzed successfully",
      data: {
        id: analysis._id,
        totalScore: analysis.totalScore,
        overallSentiment: analysis.overallSentiment,
        objectionsFound: analysis.objections.length,
        segmentsAnalyzed: analysis.segments.length,
        followUpEmailSubject: analysis.followUpEmail?.subject || "",
      },
    });
  } catch (error: any) {
    // ── Error mapping ──
    // Uses .includes("not found") to catch both:
    //   "Call not found or not yet transcribed"
    //   "Analysis not found"
    const code = error.message.includes("not found") ? 404 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};

export const getAllAnalyses = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const analyses = await analysisService.getUserAnalyses(req.user!._id.toString());
    res.status(200).json({ success: true, count: analyses.length, data: analyses });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAnalysis = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const analysis = await analysisService.getAnalysisById(
      req.params.id as string,
      req.user!._id.toString()
    );
    res.status(200).json({ success: true, data: analysis });
  } catch (error: any) {
    const code = error.message === "Analysis not found" ? 404 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};
