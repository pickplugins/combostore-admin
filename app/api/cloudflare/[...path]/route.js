/*
  A pass-through to the Cloudflare API for the Cloudflare onboarding wizard
  (components/cloudflare/ComboshopCloudflareOnboarding.jsx).

  The Vercel wizard calls api.vercel.com straight from the browser, but
  api.cloudflare.com sends no CORS headers, so the same calls from a page are
  blocked before they leave. This route forwards them unchanged: the operator's
  own API token rides in their own Authorization header, and nothing is stored
  or logged here.

  It is not an open proxy. The upstream host is fixed, and only the paths the
  wizard uses are allowed through.
*/

const UPSTREAM = "https://api.cloudflare.com/client/v4/";

const ALLOWED = [
  /^user\/tokens\/verify$/,
  /^accounts$/,
  /^zones$/,
  /^accounts\/[a-f0-9]{32}\/r2\/buckets$/,
  /^accounts\/[a-f0-9]{32}\/workers\/subdomain$/,
  /^accounts\/[a-f0-9]{32}\/workers\/domains$/,
  /^accounts\/[a-f0-9]{32}\/workers\/scripts$/,
  /^accounts\/[a-f0-9]{32}\/workers\/scripts\/[a-z0-9-]+$/,
  /^accounts\/[a-f0-9]{32}\/workers\/scripts\/[a-z0-9-]+\/(secrets|subdomain)$/,
  /^accounts\/[a-f0-9]{32}\/builds\/repos\/connections$/,
  /^accounts\/[a-f0-9]{32}\/builds\/tokens$/,
  /^accounts\/[a-f0-9]{32}\/builds\/triggers$/,
  /^accounts\/[a-f0-9]{32}\/builds\/triggers\/[a-f0-9-]+(\/environment_variables|\/builds)?$/,
  /^accounts\/[a-f0-9]{32}\/builds\/workers\/[a-f0-9]+\/triggers$/,
  /^accounts\/[a-f0-9]{32}\/builds\/builds\/[a-f0-9-]+$/,
];

const fail = (status, message) =>
  Response.json({ success: false, errors: [{ code: status, message }] }, { status });

async function forward(request, { params }) {
  const { path = [] } = await params;
  const joined = path.join("/");

  if (!ALLOWED.some((re) => re.test(joined)))
    return fail(403, `Not an allowed Cloudflare API path: ${joined}`);

  const auth = request.headers.get("authorization");
  if (!auth || !/^Bearer \S+$/.test(auth))
    return fail(401, "A Cloudflare API token is required.");

  const search = new URL(request.url).search;
  const headers = { Authorization: auth };
  const type = request.headers.get("content-type");
  if (type) headers["Content-Type"] = type;

  const hasBody = !["GET", "HEAD"].includes(request.method);

  let upstream;
  try {
    upstream = await fetch(`${UPSTREAM}${joined}${search}`, {
      method: request.method,
      headers,
      /* Bytes, not text: the Worker upload is multipart. */
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
    });
  } catch {
    return fail(502, "api.cloudflare.com could not be reached.");
  }

  return new Response(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
