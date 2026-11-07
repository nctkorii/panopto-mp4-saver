# MP4 Saver for Panopto

A small Chrome extension for saving MP4 copies of Panopto recordings when the recording owner allows downloads. It runs in the browser with the Panopto session you already use.

## Install and use

1. Clone or download this repository.
2. Open `chrome://extensions`, turn on **Developer mode**, and choose **Load unpacked**. Select this project's `extension` folder.
3. Sign in to Panopto as usual and open the recording in its own tab.
4. Click **MP4 Saver for Panopto** in the Extensions menu. Choose **Download official MP4**, or play briefly and click **Check again** to find compatible original streams.
5. Follow the transfer in Chrome Downloads.

The original-stream options use the highest resolution listed in each supported playback playlist. The extension checks that the playlist describes one complete MP4 and verifies the file length before offering it. A recording with several compatible streams can have several download options. Each file retains its source quality and track layout.

The extension supports hosted Panopto viewer pages on `*.hosted.panopto.com`. Panopto must issue an official MP4 download URL for the recording. Original-stream downloads require a compatible unencrypted byte-range playlist and a complete, unedited recording. The extension saves full streams and leaves any combining, splitting, or remuxing to your video tools.

## Build

```sh
npm test
npm run package
```

The tests use Node.js 24 and the packager uses Python 3. The package command writes a ZIP to `dist/`. GitHub Actions also tests and packages each push. See [Chrome Web Store preparation](STORE.md) and the [privacy policy](PRIVACY.md).

MP4 Saver is an independent browser extension for Panopto recordings.
