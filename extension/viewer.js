const viewerPath = /^\/Panopto\/Pages\/(?:Viewer|Embed)\.aspx$/i;
const tenantHost = /^(?:[a-z0-9-]+\.)+hosted\.panopto\.com$/;
const deliveryId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function parseHttps(value, base) {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value, base);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port) {
      url.hash = "";
      return url;
    }
  } catch {
    // A malformed URL does not identify a supported recording or stream.
  }
  return null;
}

export function parseViewer(value) {
  const url = parseHttps(value);
  if (!url || !tenantHost.test(url.hostname) || !viewerPath.test(url.pathname)) return null;
  const id = url.searchParams.get("id");
  return deliveryId.test(id ?? "") ? { url, id } : null;
}

export function approvedMp4(value, viewerUrl) {
  const url = parseHttps(value, viewerUrl);
  if (url?.origin !== viewerUrl.origin) return null;
  return /^\/Panopto\/Podcast\/Download\/[^/]+\.mp4$/i.test(url.pathname) ? url : null;
}

// This function runs in the viewer's isolated world. Return only the fields
// needed by the popup. The rest of the server response stays in the tab.
export async function inspectViewer(expectedUrl, id) {
  if (location.href.split("#")[0] !== expectedUrl) return { state: "changed" };
  const response = await fetch("/Panopto/Pages/Viewer/DeliveryInfo.aspx", {
    method: "POST",
    body: new URLSearchParams({ deliveryId: id, responseType: "json" }),
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok || !response.headers.get("Content-Type")?.includes("application/json")) {
    return { state: "unavailable" };
  }
  const data = await response.json();
  if (!data?.Delivery) return { state: "unavailable" };

  const delivery = data.Delivery;
  const allowSources = delivery.IsBroadcast === false &&
    delivery.HasSplices === false &&
    delivery.HasQuiz === false &&
    !document.querySelector("video[controlslist~='nodownload']") &&
    !Array.from(document.querySelectorAll("video")).some((video) => video.mediaKeys);
  return {
    state: "ready",
    title: typeof delivery.SessionName === "string" ? delivery.SessionName : document.title,
    downloadUrl: typeof data.DownloadUrl === "string" ? data.DownloadUrl : null,
    allowSources,
    duration: Number.isFinite(delivery.Duration) ? delivery.Duration : null,
    masters: allowSources && data.DownloadUrl
      ? performance.getEntriesByType("resource").map((entry) => entry.name)
        .filter((url) => /\/master\.m3u8(?:\?|$)/i.test(url)).slice(-24)
      : [],
  };
}

// Manifest and HEAD requests use the viewer's existing CORS context.
export async function requestMedia(expectedUrl, url, method) {
  if (location.href.split("#")[0] !== expectedUrl) return null;
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok || response.status !== 200) return null;
  if (method === "HEAD") {
    return {
      bytes: response.headers.get("Content-Length"),
      type: response.headers.get("Content-Type"),
    };
  }
  const body = await response.text();
  return body.length <= 2_000_000 ? body : null;
}

export function downloadFilename(title, suffix = "") {
  let base = title.normalize("NFC")
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "")
    .replace(/\.mp4$/i, "");
  base = Array.from(base).slice(0, 100).join("").trim().replace(/\.+$/, "");
  if (!base) base = "Panopto recording";
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base)) base = `Video ${base}`;
  return `${base}${suffix}.mp4`;
}
