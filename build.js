// Builds dist/atlas-drill.html: one self-contained file (map data, flags, fonts, icons and code inlined).
// The result makes no network requests at all, so it works from a double-click with no internet.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const esbuild = require('esbuild');
const { Resvg } = require('@resvg/resvg-js');

const root = __dirname;
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

execFileSync(process.execPath, [path.join(root, 'build-data.js')], { stdio: 'inherit', cwd: root });

// ---- app code
const parts = fs.readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.js')).sort();
fs.writeFileSync(path.join(root, 'app.js'), parts.map(f => read('src', f)).join('\n'));
esbuild.buildSync({ entryPoints: [path.join(root, 'app.js')], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: path.join(root, 'bundle.js') });

// ---- fonts: latin subset, woff2, embedded as base64 (from the @fontsource packages)
const FONTS = [
  ['barlow-condensed', 'Barlow Condensed', [500, 600, 700]],
  ['public-sans', 'Public Sans', [400, 500, 600, 700]],
  ['jetbrains-mono', 'JetBrains Mono', [500]],
];
const fontCss = FONTS.flatMap(([pkg, family, weights]) => weights.map(w => {
  const file = path.join(root, 'node_modules', '@fontsource', pkg, 'files', `${pkg}-latin-${w}-normal.woff2`);
  const b64 = fs.readFileSync(file).toString('base64');
  return `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
})).join('\n');

// ---- icons: SVG favicon, and a 180x180 PNG for the iOS home screen
const iconSvg = read('assets', 'icon.svg');
const favicon = 'data:image/svg+xml,' + encodeURIComponent(iconSvg.replace(/\s+/g, ' ').replace(/> </g, '><').trim());
const png = new Resvg(iconSvg, { fitTo: { mode: 'width', value: 180 } }).render().asPng();
const touchIcon = 'data:image/png;base64,' + Buffer.from(png).toString('base64');

// ---- assemble (data and app last, so their contents are never scanned for markers)
const data = read('data.json').split('</').join('<\\/');
const app = read('bundle.js');
const html = read('template.html')
  .split('/*__FONTS__*/').join(fontCss)
  .split('__FAVICON__').join(favicon)
  .split('__TOUCHICON__').join(touchIcon)
  .split('__DATA__').join(data)
  .split('__APP__').join(app);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'atlas-drill.html'), html);
console.log('dist/atlas-drill.html', (html.length / 1e6).toFixed(2), 'MB');
