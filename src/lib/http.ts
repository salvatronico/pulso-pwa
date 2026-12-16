import { NextRequest, NextResponse } from "next/server";

export async function readJsonBody<T>(
  req: NextRequest
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const data = (await req.json()) as T;
    if (!data || typeof data !== "object") {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "El cuerpo JSON debe ser un objeto válido." },
          { status: 400 }
        ),
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "JSON inválido en la solicitud." },
        { status: 400 }
      ),
    };
  }
}
