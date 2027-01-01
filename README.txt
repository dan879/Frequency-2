FREQUENCY — iPhone web app starter

This is the iPhone-friendly web version. It plays audio files you select from your device; it does not stream Spotify's catalogue.

To put it on your iPhone Home Screen, the files must first be hosted at an HTTPS web address. Easiest route:
1. On a computer, create a free GitHub account and a new public repository named frequency.
2. Upload all files in this folder to the repository root.
3. In repository Settings > Pages, choose Deploy from a branch, branch main, folder /(root), then Save.
4. Wait for GitHub Pages to publish, then open the displayed https://...github.io/frequency/ address in Safari on your iPhone.
5. Tap Share > Add to Home Screen. If shown, enable Open as Web App, then tap Add.

You can also use Netlify Drop to deploy the folder, which gives you an HTTPS address.

Note: iOS Safari can play selected local audio files while the app is open. The app does not upload your music anywhere. Imported files are selected from Files and are not permanently stored by this starter app after the page is closed/reloaded, so reselect them if needed.
