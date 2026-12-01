import type { NextRequest } from "next/server";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import { ok, notFound, handleApiError } from "@/lib/api-utils";
import { requireAuth } from "@/lib/api-auth";
import { mqttConfigSchema } from "@/lib/validations/auth.schema";

const VACIO = { host: "", port: 8884, username: "", password: "" };

// Devuelve la contrasena: el navegador la necesita para conectarse al broker
// (usuario de solo suscripcion, nunca se publica nada).
export async function GET(req: NextRequest) {
  try {
    await dbConnect();
    const { userId } = await requireAuth(req);
    const user = await User.findById(userId).select("+mqtt").lean();
    if (!user) throw notFound("usuario_no_encontrado:Usuario no encontrado");
    return ok({ ...VACIO, ...user.mqtt });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    await dbConnect();
    const { userId } = await requireAuth(req);
    const parsed = mqttConfigSchema.parse(await req.json());
    const user = await User.findById(userId).select("+mqtt");
    if (!user) throw notFound("usuario_no_encontrado:Usuario no encontrado");
    const password = parsed.password || user.mqtt?.password || "";
    user.mqtt = { ...parsed, password };
    await user.save();
    return ok({ ...parsed, password });
  } catch (err) {
    return handleApiError(err);
  }
}
