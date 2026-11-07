# Chrome Web Store preparation

Use the ZIP from the repository release or run `npm run package` and upload the ZIP from `dist/`. Its root contains `manifest.json`. The [128×128 icon](extension/icons/icon-128.png) and [1280×800 popup screenshot](store-assets/popup-1280x800.png) are ready to upload with the listing.

## Suggested listing

**Name** — MP4 Saver for Panopto

**Single purpose** — Save MP4 copies of Panopto recordings when the recording owner allows downloads.

**Description** — Open a recording in Panopto and use MP4 Saver to save the official MP4. For compatible recordings, you can also save the original video streams in their source quality. The extension uses your existing Panopto session and Chrome Downloads. It is an independent extension.

## Privacy practices

| Permission | Purpose |
| --- | --- |
| `activeTab` | Temporarily access the Panopto tab you choose by opening the popup. |
| `scripting` | Check download access in the viewer and read its playback playlist information. |
| `downloads` | Start the MP4 transfer you select and name the saved file. |

All extension code is in the ZIP. The developer receives no user data. The extension locally processes the active Panopto page URL, recording title, and file URLs to fulfill the download request. Use [PRIVACY.md](PRIVACY.md) as the policy text and publish it at a URL that reviewers and users can open without signing in.

## Review instructions

1. Open Panopto's public [Getting Started video](https://howtovideos.hosted.panopto.com/Panopto/Pages/Viewer.aspx?id=0cb60937-70d6-4a96-97cc-af1c01587b48).
2. Open the extension popup. Choose **Download official MP4** and check for the file in Chrome Downloads.
3. Play the recording briefly and click **Check again** to look for a compatible original stream.
4. Open the extension on a different site to see the supported-page message.

The extension checks the server-issued MP4 download URL before offering any file. Use only recordings you have permission to save. Panopto describes the viewer download settings in [How to Control Podcast Downloads](https://support.panopto.com/s/article/Control-Podcast-Downloads-for-Viewers).

Register a developer account, add the listing and privacy policy URL, then submit the package for review. Google documents the upload and review process in [Publish in the Chrome Web Store](https://developer.chrome.com/docs/webstore/publish) and its restrictions on unauthorized downloads in the [Developer Program Policies](https://developer.chrome.com/docs/webstore/program-policies/policies).
