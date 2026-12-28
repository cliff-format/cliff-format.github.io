import { inbox } from "../../lib/film-inbox";

export function GET() {
  return new Response(inbox.finalFile + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
