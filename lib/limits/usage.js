import mongoose from "mongoose";
import { connectDB } from "../db.js";
import { HttpError } from "../http.js";
import { LIMITS } from "./policy.js";

const schema = new mongoose.Schema({ _id: String, count: { type: Number, default: 0 }, expiresAt: Date });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const Counter = mongoose.models.UsageCounter || mongoose.model("UsageCounter", schema);

export const DAILY_LIMITS = Object.freeze({ upload: LIMITS.uploadsPerDay, chat: LIMITS.chatPerDay, summary: LIMITS.summariesPerDay, export: LIMITS.exportPreviewsPerDay, widget: LIMITS.widgetQuestionsPerDay });

export async function consume(userId, action, limit, intervalMs) {
  await connectDB();
  const now = Date.now();
  const window = Math.floor(now / intervalMs);
  const expiresAt = new Date((window + 1) * intervalMs);
  const id = JSON.stringify([userId, action, intervalMs, window]);
  try {
    const updated = await Counter.findOneAndUpdate(
      { _id: id, count: { $lt: limit } },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true, new: true, lean: true },
    );
    return updated.count;
  } catch (error) {
    if (error.code !== 11000) throw error;
    // Another request may have created the bucket concurrently, or it is full.
    const updated = await Counter.findOneAndUpdate({ _id: id, count: { $lt: limit } }, { $inc: { count: 1 } }, { new: true, lean: true });
    if (updated) return updated.count;
    const refusal = new HttpError(429, `Limit reached. Try again after ${expiresAt.toISOString()}.`);
    refusal.retryAfter = Math.max(1, Math.ceil((expiresAt.getTime() - now) / 1000));
    throw refusal;
  }
}

export async function consumeDaily(userId, action) {
  return consume(userId, action, DAILY_LIMITS[action], 86400000);
}

export async function dailyUsage(userId) {
  await connectDB();
  const intervalMs = 86400000;
  const window = Math.floor(Date.now() / intervalMs);
  const actions = Object.keys(DAILY_LIMITS);
  const ids = actions.map((action) => JSON.stringify([userId, action, intervalMs, window]));
  const rows = await Counter.find({ _id: { $in: ids } }).lean();
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  return { resetAt: new Date((window + 1) * intervalMs), actions: Object.fromEntries(actions.map((action, i) => [action, { used: counts.get(ids[i]) || 0, limit: DAILY_LIMITS[action] }])) };
}
