import { parseHttps } from "./viewer.js";

function linesOf(text) {
  if (typeof text !== "string") return [];
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines[0] === "#EXTM3U" ? lines.slice(1) : [];
}

function attributes(line) {
  return Object.fromEntries(
    Array.from(line.matchAll(/(?:^|,)\s*([A-Z0-9-]+)=("([^"]*)"|[^,]+)/g),
      (match) => [match[1], match[3] ?? match[2].trim()]),
  );
}

function hlsFolder(url) {
  const index = url.pathname.indexOf(".hls/");
  return index === -1 ? null : url.pathname.slice(0, index + 5);
}

function childUrl(value, parent) {
  const url = parseHttps(value, parent);
  const folder = hlsFolder(parent);
  return folder && url?.origin === parent.origin && url.pathname.startsWith(folder) ? url : null;
}

export function observedMasters(resources, viewerUrl) {
  const masters = new Map();
  for (const value of resources) {
    const url = parseHttps(value);
    if (!url || !hlsFolder(url) || !url.pathname.endsWith("/master.m3u8")) continue;
    const onViewer = url.origin === viewerUrl.origin;
    const onCdn = /^[a-z0-9]+\.cloudfront\.net$/.test(url.hostname) &&
      url.pathname.startsWith("/sessions/");
    if (onViewer || onCdn) masters.set(url.origin + url.pathname, url);
  }
  return [...masters.values()].slice(0, 4);
}

function hasKey(lines) {
  return lines.some((line) => /^#EXT-X-(?:SESSION-)?KEY:/.test(line));
}

export function selectVariant(text, master) {
  const lines = linesOf(text);
  if (hasKey(lines)) return null;
  const variants = [];
  for (const [index, line] of lines.entries()) {
    if (!line.startsWith("#EXT-X-STREAM-INF:")) continue;
    const attrs = attributes(line.slice("#EXT-X-STREAM-INF:".length));
    // An external audio group would be lost by saving the video asset alone.
    if (attrs.AUDIO) continue;
    const resolution = /^(\d+)x(\d+)$/.exec(attrs.RESOLUTION ?? "");
    const uri = lines[index + 1];
    if (!resolution || !uri || uri.startsWith("#")) continue;
    const url = childUrl(uri, master);
    if (!url?.pathname.endsWith(".m3u8")) continue;
    variants.push({
      url,
      width: Number(resolution[1]),
      height: Number(resolution[2]),
      bandwidth: Number(attrs.BANDWIDTH) || 0,
    });
  }
  return variants.sort((a, b) =>
    b.width * b.height - a.width * a.height || b.bandwidth - a.bandwidth)[0] ?? null;
}

function readRange(value) {
  const match = /^(\d+)(?:@(\d+))?$/.exec(value ?? "");
  if (!match) return null;
  const length = Number(match[1]);
  const offset = match[2] === undefined ? null : Number(match[2]);
  if (!Number.isSafeInteger(length) || length <= 0) return null;
  if (offset !== null && !Number.isSafeInteger(offset)) return null;
  return { length, offset };
}

export function inspectByteRangeMp4(text, variant) {
  const lines = linesOf(text);
  if (lines.at(-1) !== "#EXT-X-ENDLIST" || hasKey(lines)) return null;
  if (lines.some((line) => /^#EXT-X-(?:DISCONTINUITY(?::|$)|GAP|PART:|PRELOAD-HINT:|I-FRAMES-ONLY)/.test(line))) {
    return null;
  }

  let url = null;
  let bytes = 0;
  let duration = 0;
  let segmentDuration = null;
  let range = null;
  for (const line of lines.slice(0, -1)) {
    if (line.startsWith("#EXT-X-MAP:")) {
      if (url || segmentDuration !== null || range) return null;
      const attrs = attributes(line.slice("#EXT-X-MAP:".length));
      const init = readRange(attrs.BYTERANGE);
      url = childUrl(attrs.URI, variant);
      if (init?.offset !== 0 || !url?.pathname.endsWith(".mp4")) return null;
      bytes = init.length;
    } else if (line.startsWith("#EXTINF:")) {
      if (!url || segmentDuration !== null || range) return null;
      segmentDuration = Number(line.slice("#EXTINF:".length).split(",")[0]);
      if (!Number.isFinite(segmentDuration) || segmentDuration <= 0) return null;
    } else if (line.startsWith("#EXT-X-BYTERANGE:")) {
      if (segmentDuration === null || range) return null;
      range = readRange(line.slice("#EXT-X-BYTERANGE:".length));
      if (!range) return null;
    } else if (!line.startsWith("#")) {
      const media = childUrl(line, variant);
      if (!url || media?.href !== url.href || !range || segmentDuration === null) return null;
      if ((range.offset ?? bytes) !== bytes) return null;
      bytes += range.length;
      if (!Number.isSafeInteger(bytes)) return null;
      duration += segmentDuration;
      segmentDuration = null;
      range = null;
    }
  }
  return url && duration > 0 && segmentDuration === null && !range ? { url, bytes, duration } : null;
}

export async function resolveSource(master, request, recordingDuration) {
  const variant = selectVariant(await request(master, "GET"), master);
  if (!variant) return null;
  const source = inspectByteRangeMp4(await request(variant.url, "GET"), variant.url);
  // Panopto's encoder can add a small amount of padding to an unedited recording.
  if (!source || !Number.isFinite(recordingDuration) ||
      Math.abs(source.duration - recordingDuration) > 2) return null;
  const headers = await request(source.url, "HEAD");
  const type = headers?.type?.split(";")[0].trim().toLowerCase();
  if (Number(headers?.bytes) !== source.bytes || !["video/mp4", "application/octet-stream"].includes(type)) {
    return null;
  }
  return { ...source, height: variant.height };
}
