import handler from "@tanstack/react-start/server-entry";
import { handleApp, isAppPath, type AppEnv } from "./app-aguia";

// Host canônico sem www e sem barra final (exceto a raiz): variante
// responde 301 para a URL canônica, preservando caminho e query.
// /app e /api/* ficam fora da regra de barra final para não quebrar o app.
function canonicalRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  let changed = false;
  if (url.hostname === "www.ocodigoaguia.com.br") {
    url.hostname = "ocodigoaguia.com.br";
    changed = true;
  }
  if (
    url.pathname.length > 1 &&
    url.pathname.endsWith("/") &&
    !isAppPath(url.pathname)
  ) {
    url.pathname = url.pathname.replace(/\/+$/, "");
    changed = true;
  }
  if (!changed) return null;
  return Response.redirect(url.toString(), 301);
}

// Site de vendas intocado: só /app, /api/app/* e /api/kiwify-webhook
// passam pelo App Código Águia. Todo o resto segue para o handler atual.
export default {
  fetch(request: Request, env: AppEnv, ctx: unknown) {
    const redirect = canonicalRedirect(request);
    if (redirect) return redirect;
    const { pathname } = new URL(request.url);
    if (isAppPath(pathname)) return handleApp(env ?? {}, request);
    return (handler as { fetch: (r: Request, e: AppEnv, c: unknown) => Promise<Response> }).fetch(
      request,
      env,
      ctx,
    );
  },
};
