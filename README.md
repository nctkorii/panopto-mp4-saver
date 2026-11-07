# MP4 Saver for Panopto

A small Chrome extension for saving MP4 copies of Panopto recordings when the recording owner allows downloads. It runs in the browser with the Panopto session you already use.

## Before you use it

**Check your university's rules on recording, copyright, and acceptable use before using MP4 Saver.** Download, keep, or share recordings only as permitted by your institution, the rights holder, and applicable law. Permission to watch a recording does not automatically give you permission to copy or share it. If the rules are unclear, check with your instructor or university before downloading.

You are responsible for obtaining permission and for how you use the tool and the files it saves. MP4 Saver is provided as is, without warranties. To the extent permitted by applicable law, the project authors and contributors disclaim liability for claims, disciplinary actions, losses, or damages arising from use or misuse of the tool.

## Install locally

Desktop Chrome can load the extension directly from a folder. Local installation does not require a Chrome Web Store listing, developer account, or registration fee. See [Google's unpacked installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).

1. Download `panopto-mp4-saver-<version>.zip` under **Assets** on the [latest GitHub release](https://github.com/nctkorii/panopto-mp4-saver/releases/latest). Extract it to a folder you plan to keep.
2. Open `chrome://extensions` in Chrome or `brave://extensions` in Brave.
3. Turn on **Developer mode**, then select **Load unpacked**.
4. Select the extracted folder that directly contains `manifest.json`. If you downloaded the repository source instead of the release ZIP, select the repository's `extension` folder.
5. Check that **MP4 Saver for Panopto** appears in the Extensions menu. You can pin it to the toolbar.

If **Load unpacked** is unavailable on a managed school or work browser, check with your administrator. To update, extract the new release into the same folder and click **Reload** on the extension's card.

## Save a recording

1. Sign in to Panopto as usual and open the recording in its own tab.
2. Open **MP4 Saver for Panopto** from the Extensions menu. Choose **Download official MP4** when offered. To check for compatible original streams, play the recording briefly and click **Check again**.
3. Follow the transfer in the browser's Downloads panel.

The original-stream options use the highest resolution listed in each supported playback playlist. The extension checks that the playlist describes one complete MP4 and verifies the file length before offering it. A recording with several compatible streams can have several download options. Each file retains its source quality and track layout.

The extension supports hosted Panopto viewer pages on `*.hosted.panopto.com`. Panopto must issue an official MP4 download URL for the recording. Original-stream downloads require a compatible unencrypted byte-range playlist and a complete, unedited recording. The extension saves full streams and leaves any combining, splitting, or remuxing to your video tools.

## Build

```sh
npm test
npm run package
```

The tests use Node.js 24 and the packager uses Python 3. The package command writes the local installation ZIP to `dist/`. GitHub Actions also tests and packages each push. See the [privacy policy](PRIVACY.md).

MP4 Saver is an independent browser extension for Panopto recordings.
