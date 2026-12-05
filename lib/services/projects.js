// Projects: create, list, look up and delete.
import { connectDB } from "../db.js";
import { Project, toProjectJson } from "../models/Project.js";
import { Document } from "../models/Document.js";
import { WidgetHit } from "../models/WidgetHit.js";
import { getVectorStore } from "../rag/store.js";
import { HttpError } from "../http.js";
import { deleteFolder, projectFolderKey } from "../storage/disk.js";
import { LIMITS } from "../limits/policy.js";
import { withCapLock } from "../limits/cap-lock.js";

const MAX_NAME_LENGTH = 80;

// Every function takes the signed-in user's id; a project is only found if that user owns it.

export async function listProjects(userId) {
  await connectDB();
  const projects = await Project.find({ userId }).sort({ createdAt: 1 }).lean();
  const documents = await Document.find({ projectId: { $in: projects.map((project) => project._id) } })
    .sort({ createdAt: 1 })
    .lean();
  return projects.map((project) =>
    toProjectJson(project, documents.filter((document) => document.projectId === project._id)),
  );
}

export async function getProjectOrThrow(userId, projectId) {
  // Ids are strings; anything else (for example {"$ne": null} in a JSON body) is rejected here.
  if (typeof projectId !== "string") throw new HttpError(404, "Project not found.");

  await connectDB();
  // Someone else's project gets the same 404 as a missing one, so ids can't be probed.
  const project = await Project.findOne({ _id: projectId, userId }).lean();
  if (!project) throw new HttpError(404, "Project not found.");

  const documents = await Document.find({ projectId }).sort({ createdAt: 1 }).lean();
  return toProjectJson(project, documents);
}

export async function createProject(userId, name) {
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (!cleanName || cleanName.length > MAX_NAME_LENGTH) {
    throw new HttpError(400, `Enter a project name of up to ${MAX_NAME_LENGTH} characters.`);
  }

  return withCapLock(userId, async () => {
    if (await Project.countDocuments({ userId }) >= LIMITS.projects) {
      throw new HttpError(409, `You can create up to ${LIMITS.projects} folders. Delete one to create another.`);
    }
    const project = await Project.create({ userId, name: cleanName });
    return toProjectJson(project, []);
  });
}

export async function renameProject(userId, projectId, name) {
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (!cleanName || cleanName.length > MAX_NAME_LENGTH) throw new HttpError(400, `Enter a project name of up to ${MAX_NAME_LENGTH} characters.`);
  if (typeof projectId !== "string") throw new HttpError(404, "Project not found.");
  await connectDB();
  const project = await Project.findOneAndUpdate({ _id: projectId, userId }, { $set: { name: cleanName } }, { new: true, runValidators: true }).lean();
  if (!project) throw new HttpError(404, "Project not found.");
  return { id: project._id, name: project.name };
}

// Order matters: vectors → files → documents → project.
// The project record goes last, so if a step fails it is still listed and the user can retry.
export async function deleteProject(userId, projectId) {
  return withCapLock(userId, async () => {
  const project = await getProjectOrThrow(userId, projectId);
  if (project.documents.length) {
    const store = await getVectorStore(project.id);
    await store.delete({ deleteAll: true });
  }

  await deleteFolder(projectFolderKey(userId, project.id)); // all original files of this project

  await WidgetHit.deleteMany({ document: { $in: project.documents.map((doc) => doc.id) } }); // website assistants' counters
  await Document.deleteMany({ projectId: project.id });
  await Project.deleteOne({ _id: project.id });
  });
}
