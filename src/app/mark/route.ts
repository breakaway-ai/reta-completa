import { markSvg } from "@/design/tokens";

export function GET() {
  return new Response(markSvg(64), {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=86400",
    },
  });
}
