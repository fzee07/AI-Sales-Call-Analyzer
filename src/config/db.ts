// ============================================================
// MongoDB Configuration — Database Connection
// ============================================================
//
// WHAT IS MONGOOSE?
//   Mongoose is an ODM (Object Document Mapper) for MongoDB.
//   Think of it like a translator between your TypeScript code
//   and MongoDB:
//     - You define a "schema" (shape of your data) in TypeScript
//     - Mongoose converts it to MongoDB documents and back
//     - It also provides validation, hooks, and query helpers
//
//   MongoDB stores data as JSON-like "documents" in "collections"
//   (similar to rows in tables in SQL databases).
//
// WHY process.exit(1)?
//   If the database connection fails, there's no point running
//   the server — every route would fail anyway. So we crash
//   immediately with exit code 1 (error). This is a common
//   pattern: "fail fast" rather than silently serving broken responses.
//
// CONNECTION STRING FORMAT:
//   mongodb://localhost:27017/ai-sales-analyzer
//   ├─ mongodb://      → Protocol
//   ├─ localhost:27017  → Host and port (default MongoDB port)
//   └─ /ai-sales-analyzer → Database name (auto-created if missing)
// ============================================================

import mongoose from "mongoose";

const connectDB = async (): Promise<void> => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI as string);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error: any) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
