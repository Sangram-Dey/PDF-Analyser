import { deleteProject, renameProject } from "@/lib/services/projects";
import { requireUserId } from "@/lib/auth";
import { readJson, toErrorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function PATCH(request, { params }) {
  try {
    const userId = await requireUserId();
    const { name } = await readJson(request);
    return Response.json({ project: await renameProject(userId, params.projectId, name) });
  } catch (error) {
    return toErrorResponse(error, "Could not rename this project.");
  }
}

export async function DELETE(request, { params }) {
  try {
    await deleteProject(await requireUserId(), params.projectId);
    return Response.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Could not remove this project.");
  }
}
