// ============================================================
// Auth Controller — Request/Response Handling
// ============================================================
//
// WHAT IS A CONTROLLER?
//   The controller is the "middle layer" between routes and services.
//   Its responsibilities:
//     1. Extract data from the request (req.body, req.params, etc.)
//     2. Validate that required fields are present
//     3. Call the appropriate service function
//     4. Format and send the HTTP response
//
// WHAT A CONTROLLER SHOULD NOT DO:
//   - Database queries (that's the service/model's job)
//   - Business logic (that's the service's job)
//   - Token generation (that's the service's job)
//
// PATTERN: THIN CONTROLLER, FAT SERVICE
//   Controllers should be simple — extract, validate, delegate, respond.
//   All the "real work" happens in the service layer. This makes the
//   service testable without needing HTTP requests.
//
// ERROR HANDLING PATTERN:
//   Each controller wraps its logic in try/catch. If the service throws
//   an error, the catch block maps the error message to an HTTP status:
//     "Email already registered" → 409 Conflict
//     "Invalid email or password" → 401 Unauthorized
//     Anything else → 500 Internal Server Error
//
//   This pattern is called "error-based flow control" — services throw
//   descriptive errors, controllers translate them to HTTP responses.
//
// WHY Promise<void>?
//   Express route handlers don't return a value — they call res.json()
//   or res.status(). The Promise<void> return type tells TypeScript
//   "this async function doesn't return anything meaningful."
// ============================================================

import { Request, Response } from "express";
import * as authService from "./auth.service";

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    // ── Extract and validate ──
    // req.body is populated by express.json() middleware (from app.ts).
    // If the client sends { "name": "Faizan", "email": "...", "password": "..." },
    // we destructure those values here.
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ success: false, message: "Please provide name, email and password" });
      return;
    }

    // ── Delegate to service ──
    // The service handles: checking for duplicates, creating the user,
    // hashing the password (via Mongoose hook), and generating a JWT.
    const result = await authService.register({ name, email, password });

    // ── Send response ──
    // 201 = "Created" — the standard status code for successful resource creation.
    res.status(201).json({ success: true, message: "User registered", data: result });
  } catch (error: any) {
    const code = error.message === "Email already registered" ? 409 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ success: false, message: "Please provide email and password" });
      return;
    }

    // The service handles: finding the user, comparing passwords,
    // and generating a fresh JWT token.
    const result = await authService.login({ email, password });

    res.status(200).json({ success: true, message: "Login successful", data: result });
  } catch (error: any) {
    // WHY SAME MESSAGE FOR BOTH "user not found" AND "wrong password"?
    // This is a security best practice. If we said "user not found",
    // an attacker could enumerate valid email addresses. By always saying
    // "Invalid email or password", they can't tell which part was wrong.
    const code = error.message === "Invalid email or password" ? 401 : 500;
    res.status(code).json({ success: false, message: error.message });
  }
};
