// ============================================================
// Analysis Model — MongoDB Schema for AI Analysis Results
// ============================================================
//
// WHAT THIS MODEL STORES:
//   Each document represents the COMPLETE AI analysis of one sales
//   call. It contains the output of all three analysis steps:
//     Step 2: Extraction (segments, objections, sentiment)
//     Step 3: Scoring (totalScore, scoreBreakdown, strengths, improvements)
//     Step 4: Follow-up email (subject, body, tone)
//
// WHY SEPARATE FROM THE CALL MODEL?
//   The Call model stores the INPUT (audio metadata + transcript).
//   The Analysis model stores the OUTPUT (AI analysis results).
//
//   Separating them follows the "Single Responsibility Principle":
//     - A call can exist without an analysis (uploaded but not analyzed)
//     - You could run multiple analyses on the same call (different rubrics)
//     - Deleting an analysis doesn't delete the call
//
//   The `call` field links back to the Call document via ObjectId reference.
//
// SUB-SCHEMAS (segmentSchema, objectionSchema, scoreBreakdownSchema):
//   MongoDB supports nested documents — objects within objects.
//   Instead of defining these inline, we use separate schemas for:
//     1. Validation: Each nested object gets its own required fields and enums
//     2. Readability: The main schema stays clean
//     3. Reusability: Sub-schemas could be shared across models
//
// { _id: false } ON SUB-SCHEMAS:
//   By default, Mongoose adds an _id to every sub-document. For nested
//   objects that don't need their own identifier (we never query them
//   individually), we disable _id to keep the data clean.
//
// DEFAULT VALUES:
//   All array fields default to [] and strings to "". This means a
//   freshly created analysis document has valid (but empty) data for
//   every field, preventing null reference errors in the API response.
// ============================================================

import mongoose, { Schema } from "mongoose";

// ── Step 2 Sub-Schema: Call Segments ────────────────────────
// Each segment represents a phase of the sales call.
// The AI identifies these from the transcript and classifies them.
const segmentSchema = new Schema({
  segment: { type: String, required: true },       // "opening", "discovery", "pitch", etc.
  sentiment: { type: String, enum: ["positive", "neutral", "negative"], required: true },
  summary: { type: String, required: true },        // AI-generated summary of this phase
  keyQuotes: { type: [String], default: [] },       // Notable quotes from this segment
}, { _id: false });

// ── Step 2 Sub-Schema: Customer Objections ──────────────────
// Every pushback or concern raised by the customer during the call.
const objectionSchema = new Schema({
  objection: { type: String, required: true },      // What the customer said
  category: { type: String, required: true },       // "pricing", "timing", "competitor", etc.
  severity: { type: String, enum: ["low", "medium", "high"], required: true },
  handledWell: { type: Boolean, default: false },   // Did the rep respond effectively?
  suggestion: { type: String, default: "" },        // AI coaching: what could be improved
}, { _id: false });

// ── Step 3 Sub-Schema: Score Breakdown ──────────────────────
// One entry per rubric category (Opening, Discovery, Pitch, etc.)
const scoreBreakdownSchema = new Schema({
  category: { type: String, required: true },       // Rubric category name
  score: { type: Number, required: true },          // 0-100 score for this category
  feedback: { type: String, required: true },       // AI feedback explaining the score
}, { _id: false });

// ── Main Analysis Schema ────────────────────────────────────
const analysisSchema = new Schema(
  {
    // References — WHO ran this analysis and WHICH call was analyzed
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    call: { type: Schema.Types.ObjectId, ref: "Call", required: true },

    // Step 2 output: Extraction
    segments: { type: [segmentSchema], default: [] },
    objections: { type: [objectionSchema], default: [] },
    overallSentiment: { type: String, enum: ["positive", "neutral", "negative"], default: "neutral" },

    // Step 3 output: Scoring
    totalScore: { type: Number, default: 0 },
    scoreBreakdown: { type: [scoreBreakdownSchema], default: [] },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },

    // Step 4 output: Follow-up Email
    followUpEmail: {
      subject: { type: String, default: "" },
      body: { type: String, default: "" },
      tone: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

export default mongoose.model("Analysis", analysisSchema);
