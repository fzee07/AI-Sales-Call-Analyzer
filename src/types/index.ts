// ============================================================
// TypeScript Type Definitions — Central Type Registry
// ============================================================
//
// WHAT IS THIS FILE?
//   This is the single source of truth for all TypeScript interfaces
//   and types used across the application. Instead of defining types
//   in each file, we centralize them here so:
//     1. Every file imports from the same place
//     2. Changes to a type are reflected everywhere
//     3. You can see the entire data model at a glance
//
// WHY INTERFACES + MONGOOSE?
//   MongoDB is "schemaless" — it doesn't enforce structure by default.
//   But in a TypeScript app, we want type safety. So we use TWO layers:
//
//     1. TypeScript interface (this file)
//        → Compile-time safety: IDE autocomplete, type errors
//        → e.g., IUser tells TypeScript "a user has name, email, password"
//
//     2. Mongoose Schema (in model files)
//        → Runtime validation: MongoDB rejects invalid data
//        → e.g., userSchema says "email is required and unique"
//
//   Both layers describe the same shape, but serve different purposes.
//
// WHAT IS `extends Document`?
//   Mongoose's Document type adds MongoDB-specific fields and methods
//   to our interface: _id, createdAt, updatedAt, save(), remove(), etc.
//   So IUser has both our fields (name, email) AND Mongoose's fields (_id).
//
// DATA FLOW THROUGH THE PIPELINE:
//   ICall    → Holds Step 1 output (transcript from Gemini)
//   IAnalysis → Holds Steps 2-4 output (extraction, scoring, email)
//
//   The pipeline builds up an IAnalysis document step by step:
//     Step 2 fills: segments, objections, overallSentiment
//     Step 3 fills: totalScore, scoreBreakdown, strengths, improvements
//     Step 4 fills: followUpEmail { subject, body, tone }
// ============================================================

import { Document } from "mongoose";
import { Request } from "express";

// ── User Types ──────────────────────────────────────────────
// Represents a registered user of the application.
//
// WHY IS comparePassword() IN THE INTERFACE?
//   Mongoose allows adding custom methods to documents via
//   schema.methods. comparePassword is defined in user.model.ts
//   as a Mongoose method, but TypeScript doesn't know about it
//   unless we declare it here. This tells TypeScript:
//   "hey, every IUser document also has a comparePassword method."

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

// WHY AuthRequest?
//   Express's default Request type doesn't have a `user` property.
//   After our auth middleware verifies the JWT token, it attaches
//   the user document to req.user. AuthRequest extends Request to
//   tell TypeScript this property exists.
//
//   The `?` (optional) is because the middleware might not have
//   run yet — on public routes, req.user would be undefined.
export interface AuthRequest extends Request {
  user?: IUser;
}

// ── Call Types ──────────────────────────────────────────────
// Represents a sales call audio file and its transcription.
//
// STATUS LIFECYCLE:
//   "uploaded"     → Audio received, not yet processed
//   "transcribing" → Gemini is converting audio to text (Step 1)
//   "analyzing"    → Analysis pipeline is running (Steps 2-4) [reserved for future use]
//   "ready"        → Transcription complete, ready for analysis
//   "failed"       → Something went wrong during processing
//
// This status pattern is called a "state machine" — the call can only
// be in one state at a time, and transitions follow a defined order.

export type CallStatus = "uploaded" | "transcribing" | "analyzing" | "ready" | "failed";

export interface ICall extends Document {
  user: string;
  originalFileName: string;
  mimeType: string;           // e.g., "audio/mpeg", "audio/wav"
  fileSize: number;            // in bytes
  // Step 1 output
  transcript: string;          // Full text transcription from Gemini
  duration: string;            // Estimated duration, e.g., "~3 min"
  status: CallStatus;
}

// ── Analysis Types ──────────────────────────────────────────
// These types map directly to what Gemini returns in each step.
// Each interface below corresponds to a section of the AI's JSON output.

// SENTIMENT: A simple 3-value classification.
// The AI assigns one of these to each call segment AND to the overall call.
export type Sentiment = "positive" | "neutral" | "negative";

// CALL SEGMENT (Step 2 output):
// The AI breaks the call into phases. Each segment gets:
//   - A label (opening, discovery, pitch, objection_handling, closing)
//   - A sentiment classification
//   - A human-readable summary
//   - Notable quotes from that section of the call
export interface ICallSegment {
  segment: string;
  sentiment: Sentiment;
  summary: string;
  keyQuotes: string[];
}

// OBJECTION (Step 2 output):
// Every time the customer pushes back, the AI captures:
//   - What they said
//   - What category it falls into (pricing, timing, trust, etc.)
//   - How severe the objection is
//   - Whether the sales rep handled it effectively
//   - What the rep could have done better
export interface IObjection {
  objection: string;
  category: string;
  severity: "low" | "medium" | "high";
  handledWell: boolean;
  suggestion: string;
}

// SCORE BREAKDOWN (Step 3 output):
// Each rubric category (Opening, Discovery, Pitch, etc.)
// gets a 0-100 score and specific feedback from the AI.
export interface IScoreBreakdown {
  category: string;
  score: number;       // 0-100
  feedback: string;
}

// FULL ANALYSIS (combines Steps 2, 3, and 4):
// This is the complete output of the analysis pipeline.
// It references both a user (who ran it) and a call (what was analyzed).
export interface IAnalysis extends Document {
  user: string;
  call: string;
  // Step 2: Extraction
  segments: ICallSegment[];
  objections: IObjection[];
  overallSentiment: Sentiment;
  // Step 3: Scoring
  totalScore: number;
  scoreBreakdown: IScoreBreakdown[];
  strengths: string[];
  improvements: string[];
  // Step 4: Follow-up email
  followUpEmail: {
    subject: string;
    body: string;
    tone: string;       // e.g., "warm and professional", "formal"
  };
}

// ── Rubric Types ────────────────────────────────────────────
// A scoring rubric defines HOW to evaluate a sales call.
// Each category has:
//   - name: What's being scored (e.g., "Objection Handling")
//   - weight: How much it counts toward the total (should sum to 100%)
//   - description: What the AI should evaluate
//
// Currently the app uses a hardcoded DEFAULT_RUBRIC in analysis.service.ts.
// This interface exists for future extensibility — users could create
// custom rubrics tailored to their sales methodology.

export interface IRubric extends Document {
  user: string;
  name: string;
  isDefault: boolean;
  categories: {
    name: string;
    weight: number;
    description: string;
  }[];
}
