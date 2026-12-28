import type { APIRoute } from "astro";
import { sharedMaps } from "../../lib/lens-glass/optics";

export function getStaticPaths() {
  return Array.from(sharedMaps, ([data, name]) => ({ params: { map: name }, props: { data } }));
}

export const GET: APIRoute = ({ props }) => new Response(
  new Uint8Array(Buffer.from(props.data.split(",")[1], "base64")),
  { headers: { "Content-Type": "image/svg+xml" } },
);
