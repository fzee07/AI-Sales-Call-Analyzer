// ============================================================
// Auth Routes — Public Endpoints (No Token Required)
// ============================================================
//
// WHAT ARE ROUTES?
//   Routes map HTTP methods + URL paths to controller functions.
//   When Express receives a request, it checks routes top-to-bottom
//   until it finds a match.
//
// PATTERN: ROUTES → CONTROLLER → SERVICE
//   Routes define WHAT URLs exist and WHICH controller handles them.
//   Routes should be thin — no business logic, just mapping.
//
//   POST /api/auth/register  →  authController.register
//   POST /api/auth/login     →  authController.login
//
// WHY NO AUTH MIDDLEWARE HERE?
//   These are the only public routes in the app. A user can't
//   provide a JWT token if they haven't registered or logged in yet.
//   All other route files (call, analysis) use router.use(protect)
//   to require authentication.
//
// WHY Router() INSTEAD OF app.get()?
//   Express Router creates a mini-app with its own routes.
//   We export it and mount it in app.ts with:
//     app.use("/api/auth", authRoutes)
//   This keeps route definitions modular and organized by feature.
// ============================================================

import { Router } from "express";
import * as authController from "./auth.controller";

const router = Router();
router.post("/register", authController.register);
router.post("/login", authController.login);

export default router;
