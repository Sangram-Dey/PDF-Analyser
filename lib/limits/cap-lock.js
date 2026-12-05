import mongoose from "mongoose";
import { connectDB } from "../db.js";
import { HttpError } from "../http.js";

// One durable mutex per user serializes every operation that changes occupancy.
// It deliberately does not expire while a long upload can still be running.
const schema = new mongoose.Schema({ _id: String, token: String, createdAt: Date });
const CapLock = mongoose.models.CapLock || mongoose.model("CapLock", schema);

export async function acquireCapLock(userId) {
  await connectDB();
  const token = crypto.randomUUID();
  try {
    await CapLock.create({ _id: userId, token, createdAt: new Date() });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, "Another folder or document operation is in progress. Please try again when it finishes.");
    throw error;
  }
  return () => CapLock.deleteOne({ _id: userId, token });
}

export async function withCapLock(userId, work) {
  const release = await acquireCapLock(userId);
  try { return await work(); } finally { await release(); }
}
