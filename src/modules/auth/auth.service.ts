// ============================================================
// Auth Service — Business Logic for Authentication
// ============================================================
//
// WHAT IS A SERVICE?
//   The service layer contains all business logic and database
//   operations. It's the "brain" of each module. Benefits:
//     - Testable without HTTP (no req/res needed)
//     - Reusable (controllers, background jobs, or other services
//       can all call the same service functions)
//     - Single responsibility (controllers handle HTTP, services
//       handle logic)
//
// AUTHENTICATION FLOW:
//
//   REGISTER:
//     1. Check if email already exists → throw if duplicate
//     2. Create user document (password auto-hashed by pre-save hook)
//     3. Generate JWT token with the new user's ID
//     4. Return user info + token
//
//   LOGIN:
//     1. Find user by email (with password field included)
//     2. Compare submitted password with stored hash
//     3. Generate JWT token
//     4. Return user info + token
//
// JWT TOKEN STRUCTURE:
//   A JWT has 3 parts separated by dots:  header.payload.signature
//     Header:    { "alg": "HS256", "typ": "JWT" }
//     Payload:   { "id": "user_mongo_id", "iat": 1234567890, "exp": 1235172690 }
//     Signature: HMAC-SHA256(header + payload, JWT_SECRET)
//
//   The server signs the token with JWT_SECRET. When the token comes
//   back on future requests, jwt.verify() checks that the signature
//   matches — proving the token wasn't tampered with.
// ============================================================

import jwt from "jsonwebtoken";
import User from "./user.model";

// ── TOKEN GENERATION ────────────────────────────────────────
// Creates a signed JWT containing the user's MongoDB _id.
//
// jwt.sign() parameters:
//   { id: userId }  → The payload (data stored in the token)
//   JWT_SECRET       → The secret key used to sign (from .env)
//   expiresIn        → When the token expires (e.g., "7d" = 7 days)
//
// After 7 days, jwt.verify() will throw "jwt expired" and the
// user must log in again to get a fresh token.
const generateToken = (userId: string): string => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET as jwt.Secret, {
    expiresIn: process.env.JWT_EXPIRES_IN as string,
  } as jwt.SignOptions);
};

export const register = async (data: { name: string; email: string; password: string }) => {
  // ── Check for duplicate email ──
  // MongoDB's unique index would also catch this, but checking first
  // gives us a cleaner error message ("Email already registered")
  // instead of a raw MongoDB duplicate key error.
  const existing = await User.findOne({ email: data.email });
  if (existing) throw new Error("Email already registered");

  // ── Create user ──
  // User.create() is shorthand for new User(data).save().
  // The pre-save hook in user.model.ts automatically hashes
  // the password before it hits the database.
  const user = await User.create(data);
  const token = generateToken(user._id.toString());

  // ── Return safe user data ──
  // We explicitly pick which fields to return. Never return the
  // full document — it might include password hash, internal
  // Mongoose fields (__v), or other sensitive data.
  return { user: { id: user._id, name: user.name, email: user.email }, token };
};

export const login = async (data: { email: string; password: string }) => {
  // ── Find user WITH password ──
  // Remember: password has select: false in the schema, so by default
  // it's excluded from queries. .select("+password") explicitly includes it
  // because we need it to verify the login attempt.
  const user = await User.findOne({ email: data.email }).select("+password");
  if (!user) throw new Error("Invalid email or password");

  // ── Verify password ──
  // comparePassword() is a Mongoose instance method (defined in user.model.ts).
  // It uses bcrypt.compare() to check if the plain text matches the hash.
  const isValid = await user.comparePassword(data.password);
  if (!isValid) throw new Error("Invalid email or password");

  const token = generateToken(user._id.toString());
  return { user: { id: user._id, name: user.name, email: user.email }, token };
};
