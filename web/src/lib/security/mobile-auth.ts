import { NextResponse } from "next/server";
import { verifySignedPayload, type SessionPayload } from "./crypto";

export async function getMobileSession(request: Request): Promise<SessionPayload | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const verified = await verifySignedPayload<SessionPayload>(token);
  if (!verified.valid || !verified.data?.userId) {
    return null;
  }

  return verified.data;
}

export type WorkerAuthResult =
  | { ok: true; session: SessionPayload }
  | { ok: false; response: NextResponse };

export async function requireWorkerAuth(request: Request): Promise<WorkerAuthResult> {
  const session = await getMobileSession(request);
  if (!session || session.role !== "worker") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesión inválida o expirada. Ingrese nuevamente con su DNI." },
        { status: 401 }
      ),
    };
  }

  return { ok: true, session };
}
