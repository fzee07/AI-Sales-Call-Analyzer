// ============================================================
// App Entry Point — Express Server Setup
// ============================================================
//
// WHAT THIS FILE DOES:
//   This is the "main" file of the entire application. It:
//     1. Loads environment variables (.env file)
//     2. Creates the Express server
//     3. Registers global middleware (CORS, JSON parsing)
//     4. Mounts all route modules at their URL prefixes
//     5. Connects to MongoDB and starts listening for requests
//
// ARCHITECTURE PATTERN: MODULAR MONOLITH
//
//   Instead of putting all routes/logic in one giant file, this
//   project splits code into MODULES (auth, call, analysis).
//   Each module has its own routes, controller, service, and model.
//
//   app.ts only knows about the route files — it doesn't know
//   about controllers, services, or models. This is called
//   "separation of concerns".
//
//   The request flow looks like:
//     Client → app.ts → routes → controller → service → database
//
// WHY dotenv.config() IS FIRST:
//   Environment variables (API keys, DB URLs, secrets) are loaded
//   from the .env file BEFORE any other imports. This ensures that
//   when config/db.ts or config/gemini.ts run, process.env already
//   has all the values they need.
// ============================================================

import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import connectDB from "./config/db";
import authRoutes from "./modules/auth/auth.routes";
import callRoutes from "./modules/call/call.routes";
import analysisRoutes from "./modules/analysis/analysis.routes";

const app = express();

// ── GLOBAL MIDDLEWARE ───────────────────────────────────────
// Middleware runs on EVERY request before it reaches a route.
//
// cors()          → Allows requests from other domains (e.g., a React frontend
//                   on localhost:5173 calling this API on localhost:3000).
//                   Without CORS, browsers block cross-origin requests.
//
// express.json()  → Parses incoming JSON request bodies (e.g., { "email": "..." })
//                   and makes them available as req.body. The 10mb limit allows
//                   large payloads (default is 100kb which is too small for some cases).
//
// express.urlencoded() → Parses form-encoded data (like HTML form submissions).
//                        "extended: true" allows nested objects in form data.
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ── ROUTE MOUNTING ──────────────────────────────────────────
// app.use("/prefix", routerModule) mounts a router at a URL prefix.
//
// Example: authRoutes has router.post("/register", ...)
//   → Becomes: POST /api/auth/register
//
// This creates a clean API structure:
//   /api/auth/*      → Registration, login (public)
//   /api/calls/*     → Upload audio, get calls (requires auth)
//   /api/analyses/*  → Run AI analysis, get results (requires auth)
app.use("/api/auth", authRoutes);
app.use("/api/calls", callRoutes);
app.use("/api/analyses", analysisRoutes);

// ── HEALTH CHECK ────────────────────────────────────────────
// A simple endpoint that returns 200 OK if the server is running.
// Used by monitoring tools, load balancers, and Docker health checks
// to verify the API is alive without hitting a "real" endpoint.
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "AI Sales Call Analyzer API is running",
    timestamp: new Date().toISOString(),
  });
});

// ── 404 CATCH-ALL ───────────────────────────────────────────
// This middleware runs ONLY if no route above matched the request.
// It must be registered LAST — Express tries routes top-to-bottom,
// so this catches anything that "fell through".
//
// Note: This is a 2-param middleware (req, res), NOT an error handler.
// Express error handlers have 4 params: (err, req, res, next).
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

const PORT = process.env.PORT || 3000;

// ── SERVER STARTUP ──────────────────────────────────────────
// Why async? Because connectDB() is async (it awaits the MongoDB
// connection). We want the DB connected BEFORE accepting HTTP
// requests — otherwise the first few requests might fail.
//
// Why not top-level await? Because this project targets CommonJS
// modules (tsconfig: "module": "commonjs"). Top-level await only
// works in ES Modules.
const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`
    ╔══════════════════════════════════════════╗
    ║   AI Sales Call Analyzer API             ║
    ║   Running on: http://localhost:${PORT}      ║
    ║   AI: Gemini (transcribe + analysis)     ║
    ╚══════════════════════════════════════════╝
    `);
  });
};

startServer();
export default app;
