import mongoose, { Schema } from "mongoose";

const segmentSchema = new Schema({
  segment: { type: String, required: true },
  sentiment: { type: String, enum: ["positive", "neutral", "negative"], required: true },
  summary: { type: String, required: true },
  keyQuotes: { type: [String], default: [] },
}, { _id: false });

const objectionSchema = new Schema({
  objection: { type: String, required: true },
  category: { type: String, required: true },
  severity: { type: String, enum: ["low", "medium", "high"], required: true },
  handledWell: { type: Boolean, default: false },
  suggestion: { type: String, default: "" },
}, { _id: false });

const scoreBreakdownSchema = new Schema({
  category: { type: String, required: true },
  score: { type: Number, required: true },
  feedback: { type: String, required: true },
}, { _id: false });

const analysisSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    call: { type: Schema.Types.ObjectId, ref: "Call", required: true },
    // Step 2
    segments: { type: [segmentSchema], default: [] },
    objections: { type: [objectionSchema], default: [] },
    overallSentiment: { type: String, enum: ["positive", "neutral", "negative"], default: "neutral" },
    // Step 3
    totalScore: { type: Number, default: 0 },
    scoreBreakdown: { type: [scoreBreakdownSchema], default: [] },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    // Step 4
    followUpEmail: {
      subject: { type: String, default: "" },
      body: { type: String, default: "" },
      tone: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

export default mongoose.model("Analysis", analysisSchema);
