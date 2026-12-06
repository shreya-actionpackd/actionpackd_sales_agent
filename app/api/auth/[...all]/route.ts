import { auth, ensureAuthReady } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const dynamic = "force-dynamic";

const handler = toNextJsHandler(auth);

async function wrap(request: Request, method: "GET" | "POST") {
  await ensureAuthReady();
  return handler[method](request);
}

export function GET(request: Request) {
  return wrap(request, "GET");
}

export function POST(request: Request) {
  return wrap(request, "POST");
}
