// ============================================================
// Call Model — MongoDB Schema for Sales Call Records
// ============================================================
//
// WHAT THIS MODEL STORES:
//   Each document represents ONE sales call audio file uploaded
//   by a user. It stores metadata about the file and the output
//   of Step 1 (transcription).
//
//   Note: We DON'T store the audio file itself in MongoDB.
//   Audio files can be 10-25MB each — storing binary data in
//   MongoDB is inefficient. Instead, we use multer.memoryStorage()
//   to hold the file in RAM temporarily, send it to Gemini for
//   transcription, and then discard the audio. Only the resulting
//   transcript (plain text) is saved.
//
// SCHEMA FIELD EXPLANATIONS:
//
//   user: ObjectId reference to the User who uploaded this call.
//         ref: "User" enables Mongoose's populate() feature —
//         you can auto-replace the ID with the full User document.
//
//   originalFileName: The name of the uploaded file ("meeting.mp3").
//         Useful for display in the UI.
//
//   mimeType: The audio format ("audio/mpeg", "audio/wav", etc.).
//         Used when sending the file to Gemini, which needs to know
//         the format to process it correctly.
//
//   fileSize: Size in bytes. Used for logging and duration estimation.
//
//   transcript: The full text output from Gemini's transcription.
//         Initially empty (""), filled in after Step 1 completes.
//
//   duration: Estimated call length (e.g., "~3 min").
//         Currently rough-estimated from file size.
//
//   status: State machine tracking the processing lifecycle.
//         See types/index.ts for the full CallStatus type.
//
// WHY enum ON status?
//   MongoDB's enum acts as a runtime validator — if code tries to
//   set status to "invalid_status", Mongoose throws a validation error.
//   This prevents invalid states from getting into the database.
// ============================================================

import mongoose, { Schema } from "mongoose";

const callSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    originalFileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    transcript: { type: String, default: "" },
    duration: { type: String, default: "0:00" },
    status: {
      type: String,
      enum: ["uploaded", "transcribing", "analyzing", "ready", "failed"],
      default: "uploaded",
    },
  },
  { timestamps: true }
);

export default mongoose.model("Call", callSchema);
