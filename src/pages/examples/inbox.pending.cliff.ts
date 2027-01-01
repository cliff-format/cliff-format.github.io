import { inbox } from "../../lib/film-inbox";

export function GET() {
  return new Response(inbox.pendingFile + "\n", { headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Disposition": 'attachment; filename="inbox.pending.cliff"',
  } });
}
