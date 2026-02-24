// ============================================================
// User Model — MongoDB Schema + Password Hashing
// ============================================================
//
// WHAT IS A MONGOOSE MODEL?
//   A model is a constructor compiled from a Schema. It provides
//   the interface to MongoDB for CRUD operations:
//     User.create()    → Insert a new document
//     User.findOne()   → Find one document matching a query
//     User.findById()  → Find by MongoDB's auto-generated _id
//     User.deleteOne() → Delete a document
//
// SCHEMA vs MODEL vs DOCUMENT:
//   Schema   → Blueprint (defines fields, types, validation rules)
//   Model    → Class/constructor (User — used to query the collection)
//   Document → Instance (a specific user, e.g., { name: "Faizan", ... })
//
// SECURITY FEATURES IN THIS FILE:
//
//   1. PASSWORD HASHING (pre-save hook):
//      We NEVER store plain-text passwords. Before saving, bcrypt
//      converts "123456" → "$2a$12$x8K9vQ..." (irreversible hash).
//      Even if the database is breached, passwords can't be recovered.
//
//   2. select: false ON PASSWORD:
//      By default, queries EXCLUDE the password field. So when you do
//      User.findOne({ email }), the returned document won't have
//      the password. You must explicitly ask for it with .select("+password").
//      This prevents accidentally leaking password hashes in API responses.
//
//   3. comparePassword METHOD:
//      Instead of hashing the input and comparing strings, bcrypt.compare()
//      handles this securely (including timing-attack protection).
// ============================================================

import mongoose, { Schema } from "mongoose";
import bcrypt from "bcryptjs";
import { IUser } from "../../types";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
  },
  // timestamps: true → Mongoose auto-adds createdAt and updatedAt fields
  { timestamps: true }
);

// ── PRE-SAVE HOOK ───────────────────────────────────────────
// This runs automatically BEFORE every .save() or .create() call.
//
// isModified("password") check:
//   When a user updates their name or email (not password), we don't
//   want to re-hash an already-hashed password. This check ensures
//   we only hash when the password field actually changed.
//
// bcrypt.hash(password, 12):
//   The second argument (12) is the "salt rounds" — how many times
//   the hashing algorithm runs. Higher = slower = more secure.
//   12 is a good balance (~250ms per hash on modern hardware).
//
// WHY async WITHOUT next?
//   In Mongoose, async pre-hooks use the returned Promise to signal
//   completion. The `next` callback is ONLY for non-async hooks.
//   Using both async + next causes "next is not a function" errors
//   because Mongoose doesn't pass `next` to async functions.
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// ── INSTANCE METHOD ─────────────────────────────────────────
// schema.methods adds methods to individual document instances.
// So after: const user = await User.findOne(...).select("+password")
// You can call: await user.comparePassword("typed_password")
//
// bcrypt.compare() takes the plain text and the hash, then internally:
//   1. Extracts the salt from the stored hash
//   2. Hashes the candidate with the same salt
//   3. Compares the result with the stored hash
//   4. Returns true/false
userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// ── EXPORT MODEL ────────────────────────────────────────────
// mongoose.model<IUser>("User", userSchema)
//   - "User" → Collection name in MongoDB (auto-pluralized to "users")
//   - <IUser> → TypeScript generic so methods return properly typed documents
export default mongoose.model<IUser>("User", userSchema);
