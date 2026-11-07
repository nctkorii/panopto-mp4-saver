import { observedMasters, resolveSource } from "./hls.js";
import { approvedMp4, downloadFilename, inspectViewer, parseViewer, requestMedia } from "./viewer.js";

const recording = document.getElementById("recording");
const details = document.getElementById("details");
const options = document.getElementById("options");
const sources = document.getElementById("sources");
const feedback = document.getElementById("feedback");
const rescan = document.getElementById("rescan");

let busy = false;

async function runInViewer(tabId, func, args) {
  const [result] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  return result?.result;
}

function setBusy(value) {
  busy = value;
  rescan.disabled = value;
  for (const button of options.querySelectorAll("button")) button.disabled = value;
}

function say(message) {
  feedback.textContent = message;
  feedback.hidden = !message;
}

function formatBytes(bytes) {
  const mb = bytes / 1_000_000;
  return mb >= 1000 ? `${(mb / 1000).toFixed(2)} GB` : `${Math.max(0.1, mb).toFixed(1)} MB`;
}

function addOption(label, size, onDownload, primary = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = primary ? "download primary" : "download";
  const name = document.createElement("span");
  name.textContent = label;
  const caption = document.createElement("small");
  caption.textContent = size;
  button.append(name, caption);
  button.addEventListener("click", onDownload);
  options.append(button);
}

async function startDownload(tabId, viewer, source, sourceNumber) {
  if (busy) return;
  setBusy(true);
  say("Checking download access…");
  try {
    const current = await runInViewer(tabId, inspectViewer, [viewer.url.href, viewer.id]);
    const official = approvedMp4(current?.downloadUrl, viewer.url);
    if (!official || (source && !current.allowSources)) {
      say("Download access changed. Check the recording again.");
      return;
    }
    const suffix = source ? ` - Source ${sourceNumber} (${source.height}p)` : "";
    await chrome.downloads.download({
      url: source?.url.href ?? official.href,
      filename: downloadFilename(current.title, suffix),
      conflictAction: "uniquify",
    });
    say("Download started. Follow its progress in Chrome Downloads.");
  } catch {
    say("Chrome couldn’t start the download. Reload the recording and try again.");
  } finally {
    setBusy(false);
  }
}

async function scan() {
  if (busy) return;
  setBusy(true);
  recording.textContent = "Checking this tab…";
  details.textContent = "";
  sources.textContent = "";
  options.replaceChildren();
  say("");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const viewer = parseViewer(tab?.url);
    if (!viewer || tab.id === undefined) {
      recording.textContent = "Open a Panopto recording";
      details.textContent = "Open the recording in its own Panopto tab, then click this extension.";
      return;
    }
    const data = await runInViewer(tab.id, inspectViewer, [viewer.url.href, viewer.id]);
    if (data?.state !== "ready") {
      recording.textContent = "Recording unavailable";
      details.textContent = "Sign in to Panopto in this tab, open the recording, and check again.";
      return;
    }
    recording.textContent = Array.from(data.title || "Panopto recording").slice(0, 180).join("");
    const official = approvedMp4(data.downloadUrl, viewer.url);
    if (!official) {
      details.textContent = "Panopto hasn’t offered an MP4 download for this recording.";
      return;
    }
    details.textContent = "Panopto allows MP4 downloads for this recording.";
    addOption("Download official MP4", "MP4 ↓", () => startDownload(tab.id, viewer), true);
    if (!data.allowSources) return;

    const masters = observedMasters(data.masters, viewer.url);
    if (!masters.length) {
      sources.textContent = "To look for original streams, play the recording briefly and check again.";
      return;
    }
    sources.textContent = "Checking original streams…";
    const request = (url, method) =>
      runInViewer(tab.id, requestMedia, [viewer.url.href, url.href, method]);
    const results = await Promise.allSettled(
      masters.map((master) => resolveSource(master, request, data.duration)),
    );
    const files = new Map();
    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        files.set(result.value.url.href, result.value);
      }
    }
    let index = 0;
    for (const source of files.values()) {
      const number = ++index;
      addOption(`Original stream ${number} · ${source.height}p`, formatBytes(source.bytes),
        () => startDownload(tab.id, viewer, source, number));
    }
    sources.textContent = files.size
      ? "Original streams are saved as separate MP4 files."
      : "The official MP4 is available. This player’s original streams aren’t supported.";
  } catch {
    recording.textContent = "Couldn’t check this recording";
    details.textContent = "Reload the Panopto tab, then check again.";
  } finally {
    setBusy(false);
  }
}

rescan.addEventListener("click", scan);
scan();
