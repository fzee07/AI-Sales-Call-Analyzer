// ============================================================
// Analysis Routes — AI Pipeline Trigger & Results Endpoints
// ============================================================
//
// These routes handle the "analysis" side of the pipeline:
//
//   POST /api/analyses/    → Trigger the 3-step AI analysis on a call
//                            (Steps 2, 3, 4 of the pipeline)
//                            Body: { "callId": "..." }
//                            This is a LONG-RUNNING request — it makes
//                            3 sequential Gemini API calls, which can
//                            take 10-30 seconds total.
//
//   GET /api/analyses/     → List all analyses for the logged-in user
//                            Returns summary data (score, sentiment, etc.)
//                            without the full breakdown.
//
//   GET /api/analyses/:id  → Get the full analysis details including
//                            all segments, objections, scores, and email.
//
// ALL ROUTES REQUIRE AUTHENTICATION:
//   router.use(protect) applies the JWT middleware to every route
//   in this router. The user must be logged in to analyze calls
//   or view their analysis results.
//
// NO DELETE ROUTE:
//   Currently, analyses can't be deleted. This is intentional —
//   analysis history is valuable for tracking improvement over time.
//   You could add a DELETE route later if needed.
// ============================================================

import { Router } from "express";
import * as analysisController from "./analysis.controller";
import { protect } from "../../middlewares/auth";

const router = Router();
router.use(protect);

router.post("/", analysisController.analyzeCall);
router.get("/", analysisController.getAllAnalyses);
router.get("/:id", analysisController.getAnalysis);

export default router;
