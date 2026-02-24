// ============================================================
// Analysis Service — 4-Step AI Pipeline (Steps 2, 3, 4)
// ============================================================
// Step 1 (Whisper) already happened in call.service.ts
//
// This file handles the remaining 3 steps:
//
//   Step 2: Transcript → Gemini → Objections + Sentiment + Segments
//   Step 3: Extractions → Gemini → Performance Score + Rubric Feedback
//   Step 4: Score + Context → Gemini → Follow-up Email
//
// NEW CONCEPT: LONGER PROMPT CHAINS
//
// In Project 3, you chained 2 steps. Here you chain 3 steps
// (4 total including Whisper). Each step produces data that
// the next step needs. If you tried to do this in ONE prompt,
// the AI would lose focus and produce inconsistent results.
//
// Each step has:
//   - Clear input (what it receives)
//   - Clear output (what it produces)
//   - Low temperature (0.2-0.3) for consistent JSON output
// ============================================================

import ai, { CHAT_MODEL } from "../../config/gemini";
import Analysis from "./analysis.model";
import Call from "../call/call.model";

// ── Default scoring rubric ──
const DEFAULT_RUBRIC = [
  { name: "Opening & Rapport", weight: 15, description: "How well the rep opened the conversation and built initial rapport" },
  { name: "Discovery & Needs Assessment", weight: 20, description: "How effectively the rep identified customer needs and pain points" },
  { name: "Product Presentation", weight: 20, description: "Clarity, relevance, and persuasiveness of the product pitch" },
  { name: "Objection Handling", weight: 25, description: "How well the rep addressed concerns and objections" },
  { name: "Closing Technique", weight: 15, description: "Effectiveness of the closing attempt and next steps" },
  { name: "Professionalism", weight: 5, description: "Tone, language, active listening, and overall professionalism" },
];

/**
 * Run the full analysis pipeline on a transcribed call
 */
export const analyzeCall = async (callId: string, userId: string) => {
  const call = await Call.findOne({ _id: callId, user: userId, status: "ready" });
  if (!call) throw new Error("Call not found or not yet transcribed");
  if (!call.transcript || call.transcript.length < 50) {
    throw new Error("Transcript too short to analyze");
  }

  console.log(`[Analysis Pipeline] Starting 3-step analysis for call ${callId}`);

  // ══════════════════════════════════════════════════════════
  // STEP 2: Extract objections, sentiment, and call segments
  // ══════════════════════════════════════════════════════════
  console.log("[Analysis Pipeline] Step 2: Extraction...");

  const step2Response = await ai.models.generateContent({
    model: CHAT_MODEL,
    contents: `You are an expert sales call analyst. Analyze this sales call transcript and extract structured insights.

## TRANSCRIPT:
${call.transcript}

## EXTRACT:

1. **Call Segments**: Break the call into phases (opening, discovery, pitch, objection_handling, closing). For each segment identify the sentiment (positive/neutral/negative), provide a summary, and 1-2 key quotes.

2. **Objections**: List every customer objection raised. For each:
   - What was the objection?
   - Category: "pricing", "timing", "competitor", "trust", "features", "authority" (needs manager approval), or "other"
   - Severity: low/medium/high
   - Was it handled well by the sales rep?
   - What could they have done better?

3. **Overall Sentiment**: Was the call overall positive, neutral, or negative?

Respond ONLY in valid JSON:
{
  "segments": [
    {
      "segment": "opening",
      "sentiment": "positive",
      "summary": "Rep introduced themselves and company clearly",
      "keyQuotes": ["Hi, thanks for taking the time to speak with me today"]
    }
  ],
  "objections": [
    {
      "objection": "The price seems too high compared to competitors",
      "category": "pricing",
      "severity": "high",
      "handledWell": false,
      "suggestion": "Should have reframed around ROI rather than defending the price"
    }
  ],
  "overallSentiment": "neutral"
}`,
    config: { temperature: 0.2 },
  });

  const step2Raw = (step2Response.text || "{}").replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  const step2Data = JSON.parse(step2Raw);

  // ══════════════════════════════════════════════════════════
  // STEP 3: Score performance using rubric
  // ══════════════════════════════════════════════════════════
  console.log("[Analysis Pipeline] Step 3: Scoring...");

  const rubricText = DEFAULT_RUBRIC.map(
    (r) => `- ${r.name} (${r.weight}% weight): ${r.description}`
  ).join("\n");

  const step3Response = await ai.models.generateContent({
    model: CHAT_MODEL,
    contents: `You are a sales performance evaluator. Score this sales call based on the transcript and the extraction analysis.

## TRANSCRIPT:
${call.transcript}

## EXTRACTION ANALYSIS (from previous step):
${JSON.stringify(step2Data, null, 2)}

## SCORING RUBRIC:
${rubricText}

## INSTRUCTIONS:
Score each rubric category from 0-100. Calculate the total weighted score.
Also identify the top 3 strengths and top 3 areas for improvement.

Respond ONLY in valid JSON:
{
  "totalScore": 72,
  "scoreBreakdown": [
    { "category": "Opening & Rapport", "score": 85, "feedback": "Strong opener with good energy and personalization" },
    { "category": "Objection Handling", "score": 55, "feedback": "Avoided the pricing objection rather than addressing it head-on" }
  ],
  "strengths": [
    "Excellent opening with personalized research about the prospect",
    "Clear product demo with relevant use cases"
  ],
  "improvements": [
    "Needs to address pricing objections with ROI framing",
    "Should ask more discovery questions before pitching"
  ]
}`,
    config: { temperature: 0.2 },
  });

  const step3Raw = (step3Response.text || "{}").replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  const step3Data = JSON.parse(step3Raw);

  // ══════════════════════════════════════════════════════════
  // STEP 4: Generate follow-up email
  // ══════════════════════════════════════════════════════════
  console.log("[Analysis Pipeline] Step 4: Follow-up email...");

  const step4Response = await ai.models.generateContent({
    model: CHAT_MODEL,
    contents: `You are a sales email expert. Generate a follow-up email based on this sales call analysis.

## CALL CONTEXT:
- Overall Sentiment: ${step2Data.overallSentiment}
- Total Score: ${step3Data.totalScore}/100
- Key Objections: ${(step2Data.objections || []).map((o: any) => o.objection).join("; ") || "None raised"}
- Strengths: ${(step3Data.strengths || []).join("; ")}

## CALL SUMMARY (from segments):
${(step2Data.segments || []).map((s: any) => `${s.segment}: ${s.summary}`).join("\n")}

## INSTRUCTIONS:
Write a professional follow-up email that:
1. References specific points discussed in the call
2. Addresses any unresolved objections tactfully
3. Provides a clear next step / call to action
4. Matches the appropriate tone based on call sentiment

Respond ONLY in valid JSON:
{
  "subject": "Following up on our conversation about [topic]",
  "body": "Hi [Name],\\n\\nThank you for taking the time to speak with me today...",
  "tone": "warm and professional"
}`,
    config: { temperature: 0.5 },
  });

  const step4Raw = (step4Response.text || "{}").replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  const step4Data = JSON.parse(step4Raw);

  // ══════════════════════════════════════════════════════════
  // SAVE COMPLETE ANALYSIS
  // ══════════════════════════════════════════════════════════
  console.log("[Analysis Pipeline] All steps complete. Saving...");

  const analysis = await Analysis.create({
    user: userId,
    call: callId,
    // Step 2
    segments: step2Data.segments || [],
    objections: step2Data.objections || [],
    overallSentiment: step2Data.overallSentiment || "neutral",
    // Step 3
    totalScore: step3Data.totalScore || 0,
    scoreBreakdown: step3Data.scoreBreakdown || [],
    strengths: step3Data.strengths || [],
    improvements: step3Data.improvements || [],
    // Step 4
    followUpEmail: {
      subject: step4Data.subject || "",
      body: step4Data.body || "",
      tone: step4Data.tone || "",
    },
  });

  console.log(`[Analysis Pipeline] Complete. Score: ${step3Data.totalScore}/100`);

  return analysis;
};

/**
 * Get all analyses for a user
 */
export const getUserAnalyses = async (userId: string) => {
  return Analysis.find({ user: userId })
    .populate("call", "originalFileName duration status")
    .select("totalScore overallSentiment followUpEmail.subject createdAt")
    .sort({ createdAt: -1 });
};

/**
 * Get full analysis details
 */
export const getAnalysisById = async (analysisId: string, userId: string) => {
  const analysis = await Analysis.findOne({ _id: analysisId, user: userId })
    .populate("call", "originalFileName duration transcript");
  if (!analysis) throw new Error("Analysis not found");
  return analysis;
};
