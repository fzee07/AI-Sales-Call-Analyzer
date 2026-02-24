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
