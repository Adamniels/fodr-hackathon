// The web's Vite config for Dev flow's screenshots (scripts/devflow/start.sh), never for users or tests: the app's own
// config (apps/web/vite.config.ts) plus a hold on the page's load event until the page has drawn.
//
// A worker takes its pictures with Playwright's screenshot command, which captures at the load event. Fodr's pages
// render nothing until the session read (/api/v1/me) answers (apps/web/src/routes/Root.tsx), and that answer comes
// after the load event, so a picture could show an empty page, or the first screen only, in fallback fonts. Here a
// script keeps an image loading, which delays the load event, until #root has content and its fonts and images have
// started; then it lets the image finish. The hold ends on its own after ten seconds, so a page that never draws is
// still captured.
import { defineConfig, mergeConfig } from 'vite'
import appConfig from '../../apps/web/vite.config.ts'

const HOLD = '/__devflow/hold'
const HOLD_MS = 10_000

const holdScript = `(() => {
  const hold = new Image()
  hold.src = '${HOLD}'
  const release = () => { hold.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
  const root = document.getElementById('root')
  const drawn = async () => {
    observer.disconnect()
    await frame()
    await frame()
    await document.fonts.ready
    release()
  }
  const observer = new MutationObserver(() => { if (root.childElementCount > 0) void drawn() })
  observer.observe(root, { childList: true })
})()`

/** Answers the hold's image after HOLD_MS, unless the page let it go first. */
function holdResponse(req, res) {
  const timer = setTimeout(() => {
    res.statusCode = 204
    res.end()
  }, HOLD_MS)
  req.on('close', () => clearTimeout(timer))
}

/** @type {import('vite').Plugin} */
const holdLoadUntilDrawn = {
  name: 'devflow-hold-load-until-drawn',
  transformIndexHtml: () => [{ tag: 'script', children: holdScript, injectTo: 'body' }],
  configureServer: (server) => {
    server.middlewares.use(HOLD, holdResponse)
  },
}

export default defineConfig((env) => mergeConfig(appConfig(env), { plugins: [holdLoadUntilDrawn] }))
