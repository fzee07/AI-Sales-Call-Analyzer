// ============================================================
// Analysis Service — 3-Step AI Pipeline (Steps 2, 3, 4)
// ============================================================
//
// THE HEART OF THE APPLICATION
//
// Step 1 (Gemini transcription) already happened in call.service.ts.
// This file handles the remaining 3 steps:
//
//   Step 2: Transcript → Gemini → Objections + Sentiment + Segments
//   Step 3: Extractions → Gemini → Performance Score + Rubric Feedback
//   Step 4: Score + Context → Gemini → Follow-up Email
//
// ── PROMPT CHAINING (KEY AI PATTERN) ──
//
// WHY NOT DO EVERYTHING IN ONE PROMPT?
//   You COULD ask Gemini to extract, score, AND write an email in
//   one massive prompt. But this produces worse results because:
//
//   1. FOCUS: Each step has a specific role (analyst, evaluator, writer).
//      Giving the AI one clear job produces better output than asking
//      it to juggle multiple tasks simultaneously.
//
//   2. CONTEXT BUILDING: Step 3 uses Step 2's output as input.
//      The scoring is more accurate when the AI can see the structured
//      extraction rather than re-analyzing raw text.
//
//   3. RELIABILITY: If Step 2 fails (bad JSON), you know exactly where
//      the problem is. With one big prompt, debugging is harder.
//
//   4. TEMPERATURE CONTROL: Extraction and scoring need low temperature
//      (0.2) for consistency, but email writing needs moderate temperature
//      (0.5) for natural-sounding language. One prompt can't have both.
//
// ── TEMPERATURE EXPLAINED ──
//
//   Temperature controls how "creative" or "random" the AI's output is:
//     0.0 → Most deterministic (same input → nearly same output every time)
//     0.2 → Low randomness (good for structured data, JSON, analysis)
//     0.5 → Moderate (good for natural language with some creativity)
//     1.0 → High randomness (good for creative writing, brainstorming)
//     2.0 → Maximum randomness (often incoherent, rarely used)
//
//   For JSON output, LOW temperature is critical. Higher temperatures
//   can cause the AI to "get creative" with JSON structure, adding
//   unexpected fields or formatting.
//
// ── JSON EXTRACTION PATTERN ──
//
//   Each step uses this pattern to get clean JSON from the AI:
//     1. Prompt says "Respond ONLY in valid JSON" with an example
//     2. Strip markdown code fences (```json ... ```) that Gemini sometimes adds
//     3. JSON.parse() the cleaned string
//     4. Use || fallbacks for missing fields (defensive programming)
//
//   The .replace(/```json\s*/g, "").replace(/```\s*/g, "") handles
//   cases where Gemini wraps its JSON response in markdown code blocks,
//   which happens inconsistently.
// ============================================================

import ai, { CHAT_MODEL } from "../../config/gemini";
import Analysis from "./analysis.model";
import Call from "../call/call.model";

// ── DEFAULT SCORING RUBRIC ─────────────────────────────────
// This rubric defines HOW the AI evaluates a sales call.
// Each category has a weight (percentage of the total score).
// All weights sum to 100%.
//
// WHY THESE SPECIFIC CATEGORIES?
//   These are standard sales call evaluation criteria used by
//   sales managers and training programs:
//     - Opening & Rapport (15%): First impressions matter
//     - Discovery (20%): Understanding the customer's needs
//     - Product Presentation (20%): Showing the solution
//     - Objection Handling (25%): Highest weight — this is where
//       deals are won or lost
//     - Closing (15%): Asking for the sale / next step
//     - Professionalism (5%): Baseline behavior expectation
//
// The rubric is hardcoded here but could be made configurable
// per user (see IRubric type in types/index.ts).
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
 *
 * PREREQUISITES:
 *   - The call must exist and belong to the user
 *   - The call must have status "ready" (transcription complete)
 *   - The transcript must be at least 50 characters
 *
 * EXECUTION TIME:
 *   This function makes 3 sequential API calls to Gemini.
 *   Each call takes 3-10 seconds, so total time is ~10-30 seconds.
 */
export const analyzeCall = async (callId: string, userId: string) => {
  // ── Validate the call exists and is ready for analysis ──
  // We check three things in one query:
  //   1. _id matches the requested call
  //   2. user matches the authenticated user (authorization)
  //   3. status is "ready" (transcription completed successfully)
  const call = await Call.findOne({ _id: callId, user: userId, status: "ready" });
  if (!call) throw new Error("Call not found or not yet transcribed");
  if (!call.transcript || call.transcript.length < 50) {
    throw new Error("Transcript too short to analyze");
  }

  console.log(`[Analysis Pipeline] Starting 3-step analysis for call ${callId}`);

  // ══════════════════════════════════════════════════════════
  // STEP 2: EXTRACTION — Analyze the transcript
  // ══════════════════════════════════════════════════════════
  //
  // INPUT:  Raw transcript text
  // OUTPUT: Structured JSON with segments, objections, sentiment
  //
  // PROMPT ENGINEERING TECHNIQUES USED:
  //   1. ROLE ASSIGNMENT: "You are an expert sales call analyst"
  //      Telling the AI to "be" an expert improves output quality.
  //
  //   2. STRUCTURED OUTPUT: We provide an exact JSON schema example.
  //      This tells Gemini exactly what structure we expect.
  //
  //   3. ENUMERATED VALUES: We list allowed values for category,
  //      severity, sentiment. This constrains the AI's choices.
  //
  //   4. "Respond ONLY in valid JSON": Prevents the AI from adding
  //      explanatory text around the JSON.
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

  // ── Clean and parse Gemini's JSON response ──
  // Gemini sometimes wraps JSON in markdown code fences:
  //   ```json
  //   { "segments": [...] }
  //   ```
  // We strip those before parsing. The || "{}" fallback prevents
  // JSON.parse from crashing on an empty response.
  const step2Raw = (step2Response.text || "{}").replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  const step2Data = JSON.parse(step2Raw);

  // ══════════════════════════════════════════════════════════
  // STEP 3: SCORING — Evaluate performance against rubric
  // ══════════════════════════════════════════════════════════
  //
  // INPUT:  Transcript + Step 2's extraction results
  // OUTPUT: Scores per category + strengths + improvements
  //
  // WHY PASS BOTH TRANSCRIPT AND STEP 2 OUTPUT?
  //   The transcript gives the AI the raw conversation to reference.
  //   Step 2's output gives it a pre-analyzed summary, so it doesn't
  //   have to re-do the extraction work. This produces more consistent
  //   scoring because the AI is evaluating structured insights, not
  //   re-interpreting raw text (which could yield different segments).
  //
  // THE RUBRIC AS A PROMPT:
  //   We convert the rubric array into a human-readable format:
  //     "- Opening & Rapport (15% weight): How well the rep..."
  //   This tells the AI exactly what to evaluate and how much
  //   each category matters to the total score.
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
  // STEP 4: EMAIL GENERATION — Create a follow-up email
  // ══════════════════════════════════════════════════════════
  //
  // INPUT:  Sentiment, score, objections, strengths, segment summaries
  // OUTPUT: A ready-to-send follow-up email
  //
  // WHY HIGHER TEMPERATURE (0.5)?
  //   Steps 2 and 3 need strict, consistent JSON (temperature 0.2).
  //   But an email should sound natural, not robotic. Temperature 0.5
  //   gives Gemini enough creativity to write engaging prose while
  //   still following the prompt's structure.
  //
  // NOTE: We DON'T pass the full transcript to Step 4.
  //   The email only needs high-level context (what was discussed,
  //   what objections came up, what went well). Passing the full
  //   transcript would waste tokens and might cause the AI to
  //   include too much detail in the email.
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
  // SAVE COMPLETE ANALYSIS TO DATABASE
  // ══════════════════════════════════════════════════════════
  // All 3 steps are done. We now create a single Analysis document
  // containing everything. The || fallbacks ensure we store valid
  // defaults even if Gemini's response was missing a field.
  //
  // WHY CREATE, NOT UPDATE?
  //   Unlike call.service.ts (which creates first, then updates),
  //   here we only create the document AFTER all steps succeed.
  //   If any step fails, no partial analysis is saved — the error
  //   propagates to the controller and the user gets an error response.
  // ══════════════════════════════════════════════════════════
  console.log("[Analysis Pipeline] All steps complete. Saving...");

  const analysis = await Analysis.create({
    user: userId,
    call: callId,
    // Step 2 results
    segments: step2Data.segments || [],
    objections: step2Data.objections || [],
    overallSentiment: step2Data.overallSentiment || "neutral",
    // Step 3 results
    totalScore: step3Data.totalScore || 0,
    scoreBreakdown: step3Data.scoreBreakdown || [],
    strengths: step3Data.strengths || [],
    improvements: step3Data.improvements || [],
    // Step 4 results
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
 *
 * MONGOOSE FEATURES USED:
 *
 * .populate("call", "originalFileName duration status")
 *   Populate replaces the call ObjectId with the actual Call document,
 *   but ONLY includes the specified fields. Without populate, the
 *   response would have: call: "64a1b2c3..." (just an ID).
 *   With populate: call: { originalFileName: "meeting.mp3", duration: "~5 min", status: "ready" }
 *
 *   This is MongoDB's version of a SQL JOIN. It runs a second query
 *   behind the scenes to fetch the referenced documents.
 *
 * .select("totalScore overallSentiment followUpEmail.subject createdAt")
 *   Only return these specific fields. For a list view, you don't need
 *   the full segments, objections, and score breakdown — just enough
 *   to show a summary card.
 */
export const getUserAnalyses = async (userId: string) => {
  return Analysis.find({ user: userId })
    .populate("call", "originalFileName duration status")
    .select("totalScore overallSentiment followUpEmail.subject createdAt")
    .sort({ createdAt: -1 });
};

/**
 * Get full analysis details
 *
 * This returns EVERYTHING — all segments, objections, scores, email,
 * AND the call's transcript (via populate). Used when the user clicks
 * into a specific analysis to see the full report.
 *
 * .populate("call", "originalFileName duration transcript")
 *   Note we include "transcript" here (unlike the list endpoint).
 *   This lets the frontend show the analysis alongside the
 *   original transcript for context.
 */
export const getAnalysisById = async (analysisId: string, userId: string) => {
  const analysis = await Analysis.findOne({ _id: analysisId, user: userId })
    .populate("call", "originalFileName duration transcript");
  if (!analysis) throw new Error("Analysis not found");
  return analysis;
};
