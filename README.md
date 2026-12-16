# Merry Christmas

An immersive Christmas card with a full-screen, interactive WebGL scene. Tap the scene or the play icon to start the music, then tap to scatter and gather or drag to turn the tree. The optional camera control runs hand tracking in the browser; video frames are not sent to a server.

The background music is an original instrumental arrangement and recording of **Silent Night** (Franz Xaver Gruber, 1818). It loops while the experience is playing.

To add a greeting, place the audio file in this directory and set `src` on `#voice-greeting` in `index.html`. If the file is present, the tree waits in its scattered state, the music quiets under the greeting, and the tree forms when the recording ends.

Run `python -m http.server 8000` to preview locally. GitHub Pages publishes the root of `main` without a build step. Hand gestures require HTTPS or localhost and load MediaPipe only when requested.
