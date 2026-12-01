import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { POST as register } from "@/app/api/auth/register/route";
import { GET, PUT } from "./route";
import { callRoute } from "@/test-utils/api-test-helpers";

async function auth() {
  const r = Math.random().toString(36).slice(2, 8);
  const { json } = await callRoute(register, {
    method: "POST",
    body: { username: `user${r}`, email: `user${r}@test.com`, password: "password123" },
  });
  return { "x-api-key": json.data.apiKey, authorization: `Bearer ${json.data.token}` };
}

async function call(fn: typeof GET, headers: Record<string, string>, body?: unknown) {
  const req = new NextRequest("http://localhost/api/auth/mqtt", {
    method: body ? "PUT" : "GET",
    headers: { ...headers, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const res = await fn(req);
  return { status: res.status, json: await res.json() };
}

describe("/api/auth/mqtt", () => {
  it("vacio por defecto, guarda, limpia el host y mantiene la contrasena si llega vacia", async () => {
    const h = await auth();
    expect((await call(GET, h)).json.data).toEqual({ host: "", port: 8884, username: "", password: "" });

    await call(PUT, h, { host: "wss://abc.s1.eu.hivemq.cloud:8884/mqtt", port: 8884, username: "lector", password: "secreta" });
    await call(PUT, h, { host: "abc.s1.eu.hivemq.cloud", port: 8884, username: "lector", password: "" });
    expect((await call(GET, h)).json.data).toEqual({
      host: "abc.s1.eu.hivemq.cloud",
      port: 8884,
      username: "lector",
      password: "secreta",
    });
  });

  it("rechaza puerto invalido y sin sesion", async () => {
    const h = await auth();
    expect((await call(PUT, h, { host: "x", port: 70000 })).status).toBe(400);
    expect((await call(GET, {})).status).toBe(401);
  });
});
