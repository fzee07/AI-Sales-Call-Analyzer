// ============================================================
// Auth Middleware — JWT Token Verification (Route Guard)
// ============================================================
//
// WHAT IS MIDDLEWARE?
//   Middleware is a function that runs BETWEEN the incoming request
//   and the route handler. It can:
//     - Modify the request (add properties like req.user)
//     - End the request early (send 401 if not authorized)
//     - Pass control to the next middleware/route via next()
//
// WHAT IS JWT (JSON Web Token)?
//   JWT is a way to prove identity without sending username/password
//   on every request. The flow works like this:
//
//     1. User logs in with email + password
//     2. Server verifies credentials and creates a JWT token
//        (a signed string containing the user's ID)
//     3. Server sends the token back to the client
//     4. Client stores the token (localStorage, cookie, etc.)
//     5. On every subsequent request, client sends the token in
//        the Authorization header: "Bearer <token>"
//     6. THIS MIDDLEWARE verifies that token and attaches the user
//
//   WHY NOT JUST USE SESSIONS?
//     Sessions require server-side storage (memory/Redis/DB).
//     JWTs are "stateless" — the token itself contains all the info
//     the server needs. This makes scaling easier (any server can
//     verify the token without sharing session state).
//
// HOW THIS MIDDLEWARE IS USED:
//   In route files, we apply it as a guard:
//     router.use(protect);           → All routes in this router require auth
//     router.get("/", protect, fn); → Only this specific route requires auth
//
//   Routes without this middleware (like /api/auth/register) are public.
// ============================================================

import { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import User from "../modules/auth/user.model";
import { AuthRequest } from "../types";

export const protect = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    // ── STEP 1: Extract the token from the Authorization header ──
    // The client sends: Authorization: Bearer eyJhbGciOiJI...
    // We split on space and take the second part (the actual token).
    //
    // Optional chaining (?.) safely handles the case where
    // the Authorization header doesn't exist at all.
    let token: string | undefined;
    if (req.headers.authorization?.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    }
    if (!token) {
      res.status(401).json({ success: false, message: "Not authorized. No token provided." });
      return;
    }

    // ── STEP 2: Verify the token ──
    // jwt.verify() does two things:
    //   1. Checks the token hasn't been tampered with (signature check)
    //   2. Checks the token hasn't expired (exp claim)
    // If either fails, it throws an error → caught by our catch block.
    //
    // The decoded payload contains { id: "user_mongo_id", iat: ..., exp: ... }
    // We only need the id to look up the user.
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: string };

    // ── STEP 3: Look up the user in the database ──
    // Why look up the user instead of just trusting the token?
    //   - The user might have been deleted after the token was issued
    //   - We might need fresh user data (role changes, etc.)
    //   - It confirms the user actually exists in our system
    const user = await User.findById(decoded.id);
    if (!user) {
      res.status(401).json({ success: false, message: "User no longer exists" });
      return;
    }

    // ── STEP 4: Attach user to the request and continue ──
    // By setting req.user, all downstream route handlers can access
    // the authenticated user without doing another database lookup.
    // This is why we use AuthRequest instead of Request — it has
    // the user property.
    req.user = user;
    next();
  } catch (error) {
    // Token verification failed — expired, tampered, or invalid format
    res.status(401).json({ success: false, message: "Not authorized. Invalid token." });
  }
};
