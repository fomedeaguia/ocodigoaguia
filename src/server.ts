import handler from "@tanstack/react-start/server-entry";
import { handleApp, isAppPath, type AppEnv } from "./app-aguia";

// Site de vendas intocado: só /app, /api/app/* e /api/kiwify-webhook
// passam pelo App Código Águia. Todo o resto segue para o handler atual.
export default {
  fetch(request: Request, env: AppEnv, ctx: unknown) {
    const { pathname } = new URL(request.url);
    if (isAppPath(pathname)) return handleApp(env ?? {}, request);
    return (handler as { fetch: (r: Request, e: AppEnv, c: unknown) => Promise<Response> }).fetch(
      request,
      env,
      ctx,
    );
  },
};
