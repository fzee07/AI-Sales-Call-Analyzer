// ============================================================
// Call Service — Audio Upload & Gemini Transcription
// ============================================================
// PIPELINE STEP 1: Audio → Text
//
// Gemini handles audio natively — we send the audio as base64
// inline data and ask it to transcribe. Benefits:
//   - Single AI provider (no OpenAI dependency)
//   - Native Hindi/Hinglish support
//   - Generous free tier (1,500 req/day on Flash)
//
// HOW IT WORKS:
//   - We receive the audio as a Buffer (multer stores it in memory)
//   - Convert to base64 and send as inlineData to Gemini
//   - Gemini returns the transcript text
//
// AFTER THIS STEP:
//   Audio file → Gemini → Plain text transcript
//   Then we feed this text to Gemini for analysis (Steps 2-4)
// ============================================================

import ai, { CHAT_MODEL } from "../../config/gemini";
import Call from "./call.model";

/**
 * Upload audio and transcribe via Gemini
 */
export const uploadAndTranscribe = async (
  audioBuffer: Buffer,
  originalFileName: string,
  mimeType: string,
  userId: string
) => {
  // Create call record
  const call = await Call.create({
    user: userId,
    originalFileName,
    mimeType,
    fileSize: audioBuffer.length,
    status: "transcribing",
  });

  try {
    console.log(`[Call Pipeline] Transcribing ${originalFileName} (${(audioBuffer.length / 1024 / 1024).toFixed(2)} MB)`);

    // ── GEMINI TRANSCRIPTION ──
    const base64Audio = audioBuffer.toString("base64");

    const response = await ai.models.generateContent({
      model: CHAT_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Audio,
              },
            },
            {
              text: "Transcribe this audio accurately. If the language is Hindi or Hinglish, transcribe in the original language. Return ONLY the transcript text, nothing else.",
            },
          ],
        },
      ],
    });

    const transcription = response.text || "";

    // Estimate duration from file size (rough: ~1MB per minute for MP3)
    const estimatedMinutes = Math.round(audioBuffer.length / 1024 / 1024);
    const duration = `~${estimatedMinutes} min`;

    // Save transcript
    call.transcript = transcription;
    call.duration = duration;
    call.status = "ready";
    await call.save();

    console.log(
      `[Call Pipeline] Transcribed: ${transcription.length} chars, ${duration}`
    );

    return call;
  } catch (error: any) {
    call.status = "failed";
    await call.save();
    throw new Error(`Transcription failed: ${error.message}`);
  }
};

/**
 * Get all calls for a user
 */
export const getUserCalls = async (userId: string) => {
  return Call.find({ user: userId })
    .select("-transcript") // Don't return full transcript in list
    .sort({ createdAt: -1 });
};

/**
 * Get a single call with full transcript
 */
export const getCallById = async (callId: string, userId: string) => {
  const call = await Call.findOne({ _id: callId, user: userId });
  if (!call) throw new Error("Call not found");
  return call;
};

/**
 * Delete a call
 */
export const deleteCall = async (callId: string, userId: string) => {
  const call = await Call.findOne({ _id: callId, user: userId });
  if (!call) throw new Error("Call not found");
  await Call.deleteOne({ _id: callId });
};
