// ============================================================
// Call Service — Audio Upload & Gemini Transcription
// ============================================================
//
// PIPELINE STEP 1: Audio → Text
//
// This is the FIRST step in the 4-step AI pipeline:
//   Step 1: Audio → Gemini → Plain text transcript    ← THIS FILE
//   Step 2: Transcript → Gemini → Objections + Sentiment
//   Step 3: Extraction → Gemini → Performance Score
//   Step 4: Context → Gemini → Follow-up Email
//
// HOW GEMINI HANDLES AUDIO:
//   Unlike traditional speech-to-text APIs (e.g., Whisper) that have
//   a dedicated audio endpoint, Gemini is a multimodal model — it
//   understands text, images, AND audio natively.
//
//   We send the audio as base64-encoded inline data alongside a text
//   prompt. Gemini processes both together — it "listens" to the audio
//   and follows the text instruction to produce a transcript.
//
//   WHAT IS BASE64?
//     Base64 is a way to encode binary data (audio bytes) as a text
//     string using only safe ASCII characters (A-Z, a-z, 0-9, +, /).
//     This is necessary because JSON (the API format) can't contain
//     raw binary data. Base64 increases the size by ~33%, so a 15MB
//     audio file becomes ~20MB in base64.
//
// WHY GEMINI OVER WHISPER?
//   - Single API key: No need for a separate OpenAI account
//   - Hindi/Hinglish support: Gemini handles mixed-language natively
//   - Free tier: 1,500 requests/day on Gemini Flash
//   - One dependency less: Removed the entire openai npm package
//
// INLINEDATA vs FILE API:
//   For small files (<20MB), inlineData (base64) works great.
//   For larger files, Google offers a File API that uploads the
//   file first, then references it by URI. We use inlineData here
//   because sales calls are typically under 25MB.
// ============================================================

import ai, { CHAT_MODEL } from "../../config/gemini";
import Call from "./call.model";

/**
 * Upload audio and transcribe via Gemini
 *
 * This function handles the entire Step 1 lifecycle:
 *   1. Create a call record in MongoDB (status: "transcribing")
 *   2. Send audio to Gemini for transcription
 *   3. Save the transcript and update status to "ready"
 *   4. If anything fails, mark status as "failed"
 */
export const uploadAndTranscribe = async (
  audioBuffer: Buffer,
  originalFileName: string,
  mimeType: string,
  userId: string
) => {
  // ── Create call record BEFORE transcription ──
  // We create the DB record first with status "transcribing" so:
  //   1. The user can see the call exists (even if still processing)
  //   2. If transcription fails, we have a record to mark as "failed"
  //   3. We have the document ready to update with the transcript
  const call = await Call.create({
    user: userId,
    originalFileName,
    mimeType,
    fileSize: audioBuffer.length,
    status: "transcribing",
  });

  try {
    console.log(`[Call Pipeline] Transcribing ${originalFileName} (${(audioBuffer.length / 1024 / 1024).toFixed(2)} MB)`);

    // ── Convert audio to base64 ──
    // Buffer is Node.js's way of representing binary data in memory.
    // .toString("base64") encodes it as a text-safe string for the API.
    const base64Audio = audioBuffer.toString("base64");

    // ── Call Gemini's generateContent API ──
    // The `contents` array describes the conversation with the AI.
    // Each item has a `role` ("user" or "model") and `parts`.
    //
    // We send TWO parts in one message:
    //   1. inlineData: The audio file (base64 + MIME type)
    //   2. text: The instruction telling Gemini what to do
    //
    // Gemini processes both together — it "listens" to the audio
    // and follows the text instruction to produce a transcript.
    const response = await ai.models.generateContent({
      model: CHAT_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: mimeType,   // Tells Gemini the audio format
                data: base64Audio,     // The actual audio content
              },
            },
            {
              text: "Transcribe this audio accurately. If the language is Hindi or Hinglish, transcribe in the original language. Return ONLY the transcript text, nothing else.",
            },
          ],
        },
      ],
    });

    // ── Extract the transcript ──
    // response.text is a convenience getter that extracts the text
    // from the API response. Falls back to empty string if Gemini
    // returned nothing (shouldn't happen, but safe default).
    const transcription = response.text || "";

    // ── Estimate duration ──
    // A rough heuristic: MP3 files are approximately 1MB per minute
    // at 128kbps. Not accurate for WAV or high-bitrate files, but
    // it's a reasonable ballpark for display purposes.
    const estimatedMinutes = Math.round(audioBuffer.length / 1024 / 1024);
    const duration = `~${estimatedMinutes} min`;

    // ── Save transcript to the existing call document ──
    // We update the document we created earlier rather than creating
    // a new one. call.save() triggers Mongoose validation and any
    // pre-save hooks (though Call doesn't have any).
    call.transcript = transcription;
    call.duration = duration;
    call.status = "ready";
    await call.save();

    console.log(
      `[Call Pipeline] Transcribed: ${transcription.length} chars, ${duration}`
    );

    return call;
  } catch (error: any) {
    // ── Mark as failed ──
    // If Gemini is down, the API key is invalid, or the audio is
    // corrupted, we mark the call as "failed" so the user knows
    // something went wrong and can retry or re-upload.
    call.status = "failed";
    await call.save();
    throw new Error(`Transcription failed: ${error.message}`);
  }
};

/**
 * Get all calls for a user
 *
 * .select("-transcript") excludes the transcript field from results.
 * Transcripts can be thousands of characters — no need to send all
 * that data in a list view. The client fetches the full transcript
 * only when viewing a specific call via getCallById().
 *
 * .sort({ createdAt: -1 }) returns newest calls first.
 * -1 = descending order (newest first).
 */
export const getUserCalls = async (userId: string) => {
  return Call.find({ user: userId })
    .select("-transcript")
    .sort({ createdAt: -1 });
};

/**
 * Get a single call with full transcript
 *
 * WHY FILTER BY BOTH callId AND userId?
 *   Security: This ensures users can only access their OWN calls.
 *   Without the userId filter, any authenticated user could view
 *   any call by guessing the MongoDB ObjectId. This pattern is
 *   called "authorization" — verifying the user has PERMISSION,
 *   not just that they're authenticated.
 */
export const getCallById = async (callId: string, userId: string) => {
  const call = await Call.findOne({ _id: callId, user: userId });
  if (!call) throw new Error("Call not found");
  return call;
};

/**
 * Delete a call
 *
 * Uses findOne + deleteOne (two queries) instead of findOneAndDelete
 * so we can throw a descriptive error if the call doesn't exist.
 * The controller maps "Call not found" to a 404 status code.
 */
export const deleteCall = async (callId: string, userId: string) => {
  const call = await Call.findOne({ _id: callId, user: userId });
  if (!call) throw new Error("Call not found");
  await Call.deleteOne({ _id: callId });
};
