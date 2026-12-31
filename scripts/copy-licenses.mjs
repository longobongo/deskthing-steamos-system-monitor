// Runs before every build: the app's and fonts' licences must travel with the packaged zip.
import fs from 'node:fs'

const licenses = {
  'System-Monitor-MIT.txt': 'LICENSE',
  'Plus-Jakarta-Sans-OFL.txt': 'src/fonts/OFL.txt',
  'Inter-OFL.txt': 'node_modules/@fontsource-variable/inter/LICENSE',
  'Outfit-OFL.txt': 'node_modules/@fontsource-variable/outfit/LICENSE'
}

fs.mkdirSync('deskthing/licenses', { recursive: true })
for (const [name, source] of Object.entries(licenses)) fs.copyFileSync(source, `deskthing/licenses/${name}`)
