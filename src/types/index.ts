import { Document } from "mongoose";
import { Request } from "express";

// ── User Types ──────────────────────────────────────────────

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

export interface AuthRequest extends Request {
  user?: IUser;
}

// ── Call Types ──────────────────────────────────────────────

export type CallStatus = "uploaded" | "transcribing" | "analyzing" | "ready" | "failed";

export interface ICall extends Document {
  user: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  // Step 1 output
  transcript: string;
  duration: string; // e.g., "12:34"
  status: CallStatus;
}

// ── Analysis Types ──────────────────────────────────────────

// Sentiment per call segment
export type Sentiment = "positive" | "neutral" | "negative";

export interface ICallSegment {
  segment: string; // "opening" | "pitch" | "objection_handling" | "closing"
  sentiment: Sentiment;
  summary: string;
  keyQuotes: string[];
}

export interface IObjection {
  objection: string;
  category: string; // e.g., "pricing", "timing", "competitor", "trust"
  severity: "low" | "medium" | "high";
  handledWell: boolean;
  suggestion: string;
}

export interface IScoreBreakdown {
  category: string;
  score: number; // 0-100
  feedback: string;
}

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
    tone: string;
  };
}

// ── Rubric Types ────────────────────────────────────────────

export interface IRubric extends Document {
  user: string;
  name: string;
  isDefault: boolean;
  categories: {
    name: string;
    weight: number; // percentage weight (all should sum to 100)
    description: string;
  }[];
}
