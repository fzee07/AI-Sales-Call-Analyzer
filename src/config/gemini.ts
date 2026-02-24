// ============================================================
// Gemini AI Configuration — Single AI Provider
// ============================================================
//
// WHAT IS GEMINI?
//   Gemini is Google's family of large language models (LLMs).
//   This project uses Gemini for ALL AI tasks:
//     Step 1: Audio transcription (speech-to-text)
//     Step 2: Extract objections, sentiment, call segments
//     Step 3: Score sales performance against a rubric
//     Step 4: Generate a follow-up email
//
// WHAT IS @google/genai?
//   The official Google Gen AI SDK for Node.js. It provides a
//   simple interface to call Gemini models. Key method:
//     ai.models.generateContent({ model, contents, config })
//
// WHY gemini-2.5-flash?
//   Google offers multiple Gemini models:
//     - gemini-2.5-pro   → Most capable, slower, more expensive
//     - gemini-2.5-flash → Fast, cheap, great for structured output
//     - gemini-2.0-flash → Previous generation
//
//   Flash is ideal here because:
//     1. Our prompts are well-structured with clear JSON schemas
//     2. Speed matters — we run 3-4 sequential AI calls per analysis
//     3. Free tier: 1,500 requests/day (generous for development)
//     4. Handles audio natively (no separate transcription API needed)
//
// EXPORTED VALUES:
//   - default export (ai): The GoogleGenAI client instance
//   - CHAT_MODEL: The model name string, used in all generateContent calls
//     Having it in one place means changing models is a single-line edit
// ============================================================

import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
export const CHAT_MODEL = "gemini-2.5-flash";

export default ai;
