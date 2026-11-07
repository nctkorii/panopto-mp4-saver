import assert from "node:assert/strict";
import test from "node:test";
import { inspectByteRangeMp4, observedMasters, resolveSource, selectVariant } from "../extension/hls.js";
import { approvedMp4, downloadFilename, parseViewer } from "../extension/viewer.js";

const viewer = parseViewer(
  "https://demo.hosted.panopto.com/Panopto/Pages/Viewer.aspx?id=00000000-0000-4000-8000-000000000001",
).url;
const master = new URL("https://testcdn.cloudfront.net/sessions/sample/recording.hls/master.m3u8?token=abc");
const variant = new URL("hd/index.m3u8?token=def", master);
const masterText = `#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=400000,RESOLUTION=854x480
sd/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2100000,RESOLUTION=1920x1080
hd/index.m3u8?token=def
`;
const mediaText = `#EXTM3U
#EXT-X-PLAYLIST-TYPE:VOD
#EXT-X-MAP:URI="fragmented.mp4?token=ghi",BYTERANGE="1200@0"
#EXTINF:9.0,
#EXT-X-BYTERANGE:12000@1200
fragmented.mp4?token=ghi
#EXTINF:8.5,
#EXT-X-BYTERANGE:13000
fragmented.mp4?token=ghi
#EXT-X-ENDLIST
`;

test("only an official same-tenant MP4 download URL establishes download access", () => {
  assert.equal(approvedMp4(null, viewer), null);
  assert.equal(approvedMp4("https://other.hosted.panopto.com/Panopto/Podcast/Download/a.mp4", viewer), null);
  assert.equal(approvedMp4("/Panopto/Podcast/Download/a.m4a", viewer), null);
  assert.equal(approvedMp4("/video.mp4", viewer), null);
  assert.equal(approvedMp4("/Panopto/Podcast/Download/a.mp4?token=abc", viewer).search, "?token=abc");
  assert.equal(parseViewer(viewer.href.replace("hosted.panopto.com", "hosted.panopto.com.example")), null);
  assert.equal(parseViewer(viewer.href.replace("Viewer.aspx", "Sessions/List.aspx")), null);
});

test("only observed Panopto masters are used, keeping the latest request URL", () => {
  const urls = observedMasters([
    master.href.replace("abc", "old"),
    "https://other.example/sessions/sample/recording.hls/master.m3u8",
    "https://testcdn.cloudfront.net/unrelated/recording.hls/master.m3u8",
    master.href,
  ], viewer);
  assert.deepEqual(urls.map((url) => url.href), [master.href]);
});

test("picks the highest resolution variant and keeps its signed query", () => {
  const chosen = selectVariant(masterText, master);
  assert.equal(chosen.height, 1080);
  assert.equal(chosen.url.href, variant.href);
  assert.equal(selectVariant(masterText.replace("RESOLUTION=1920x1080", 'RESOLUTION=1920x1080,AUDIO="separate"'), master).height, 480);
  assert.equal(selectVariant(masterText.replace("hd/index.m3u8?token=def", "../other.hls/index.m3u8"), master).height, 480);
  assert.equal(selectVariant(masterText + '#EXT-X-SESSION-KEY:METHOD=AES-128,URI="key"', master), null);
});

test("validates contiguous explicit and implicit MP4 ranges and preserves the source query", () => {
  const result = inspectByteRangeMp4(mediaText, variant);
  assert.equal(result.url.href, new URL("fragmented.mp4?token=ghi", variant).href);
  assert.equal(result.bytes, 26200);
  assert.equal(result.duration, 17.5);
});

test("rejects encrypted, live, partial, and multi-object playlists", () => {
  for (const text of [
    mediaText.replace("#EXTINF:9.0,", '#EXT-X-KEY:METHOD=AES-128,URI="key"\n#EXTINF:9.0,'),
    mediaText.replace("#EXT-X-ENDLIST", ""),
    mediaText.replace("12000@1200", "12000@1300"),
    mediaText.replace("fragmented.mp4?token=ghi\n#EXT-X-ENDLIST", "second.mp4\n#EXT-X-ENDLIST"),
    mediaText.replace("1200@0", "1200@10"),
    mediaText.replace("#EXTINF:8.5,", "#EXT-X-DISCONTINUITY\n#EXTINF:8.5,"),
  ]) {
    assert.equal(inspectByteRangeMp4(text, variant), null);
  }
});

test("verifies HEAD length, media type, and duration before offering an original", async () => {
  const request = (bytes, type) => async (url, method) => {
    if (method === "HEAD") return { bytes, type };
    return url.href === master.href ? masterText : mediaText;
  };
  assert.equal((await resolveSource(master, request("26200", "video/mp4"), 17.5)).height, 1080);
  assert.equal((await resolveSource(master, request("26200", "video/mp4"), 15.7)).height, 1080);
  assert.equal(await resolveSource(master, request("26300", "video/mp4"), 17.5), null);
  assert.equal(await resolveSource(master, request("26200", "text/html"), 17.5), null);
  assert.equal(await resolveSource(master, request("26200", "video/mp4"), 20), null);
});

test("produces safe, bounded filenames with a single MP4 extension", () => {
  assert.equal(downloadFilename("../../CON"), "Video CON.mp4");
  assert.equal(downloadFilename("Lecture: Synthesis.mp4", " - Source 1 (1080p)"), "Lecture Synthesis - Source 1 (1080p).mp4");
  assert.equal(downloadFilename("..."), "Panopto recording.mp4");
  assert.equal(downloadFilename("a".repeat(1000)).length, 104);
});
