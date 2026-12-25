import { createFileRoute } from "@tanstack/react-router";

// OG padrão do domínio: busca a foto reserva e responde 200 image/jpeg.
// Se a foto externa cair, devolve SVG válido com status 200, nunca 404/500
// por falta de chave ou foto removida.
const SOURCE =
  "https://images.unsplash.com/photo-1611689342806-0863700ce1e4?auto=format&fit=crop&w=1200&h=630&q=80";

const FALLBACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#101010"/><text x="600" y="300" font-family="Georgia,serif" font-size="72" fill="#ffbb00" text-anchor="middle">O Código Águia</text><text x="600" y="370" font-family="Georgia,serif" font-size="32" fill="#ffffff" text-anchor="middle">Seja a águia, não o bando</text></svg>`;

export const Route = createFileRoute("/og-image.jpg")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const upstream = await fetch(SOURCE);
          if (upstream.ok && upstream.body) {
            return new Response(upstream.body, {
              status: 200,
              headers: {
                "Content-Type": upstream.headers.get("Content-Type") || "image/jpeg",
                "Cache-Control": "public, max-age=86400",
              },
            });
          }
        } catch {
          // cai para o SVG reserva abaixo
        }
        return new Response(FALLBACK_SVG, {
          status: 200,
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
