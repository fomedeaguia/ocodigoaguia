import { createAPIFileRoute } from "@tanstack/react-start/api";
import { SITE_URL } from "@/lib/seo";

export const APIRoute = createAPIFileRoute("/robots.txt")({
  GET: () => {
    const content = [
      "User-agent: *",
      "Allow: /",
      "",
      `Sitemap: ${SITE_URL}/sitemap.xml`,
      "",
    ].join("\n");
    return new Response(content, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  },
});
