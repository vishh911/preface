// Writes the public address into the pages, robots.txt and sitemap.xml. Run it once the real address is known, then deploy.
//   node scripts/site.mjs https://preface.example.workers.dev     sets the address
//   node scripts/site.mjs --check                                fails if no address is set, or if the files disagree
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
const arg = process.argv[2], P = 'public/', PAGES = { 'index.html': '/', 'how-it-works.html': '/how-it-works' };
const read = (f) => readFileSync(P + f, 'utf8'), BLOCK = /<!-- address -->[\s\S]*?<!-- \/address -->/;
const stop = (m) => { console.error(m); process.exit(1); };
if (arg === '--check') {
  const found = Object.entries(PAGES).map(([f, path]) => [read(f).match(/<link rel="canonical" href="(https:\/\/[^"/]+)([^"]*)"/), path]);
  if (found.some(([m, path]) => !m || m[2] !== path)) stop('No public address yet. Run: node scripts/site.mjs https://your-address');
  const site = found[0][0][1];
  if (found.some(([m]) => m[1] !== site) || !existsSync(P + 'sitemap.xml') || !read('sitemap.xml').includes(`<loc>${site}/</loc>`) || !read('robots.txt').includes(`Sitemap: ${site}/sitemap.xml`)) stop('The address differs between files. Run scripts/site.mjs again.');
  console.log('Public address: ' + site);
} else {
  const clear = arg === '--clear';
  let site = '';
  if (!clear) {
    let u;
    try { u = new URL(arg); } catch { stop('Give the full address, such as https://preface.example.workers.dev'); }
    if (u.protocol !== 'https:' || u.pathname !== '/' || u.search || u.hash || ['localhost', '127.0.0.1'].includes(u.hostname)) stop('Use the https address of the site, with nothing after the name.');
    site = u.origin;
  }
  for (const [f, path] of Object.entries(PAGES)) {
    const s = read(f);
    if (!BLOCK.test(s)) stop(f + ' has lost its address block.');
    const tags = clear ? '' : `\n    <link rel="canonical" href="${site}${path}" />\n    <meta property="og:url" content="${site}${path}" />\n    <meta property="og:image" content="${site}/assets/social.png" />\n    <meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />\n    <meta property="og:image:alt" content="Two pins, a prospect and what you sell, pass through stacked pages and meet on one." />\n    <meta name="twitter:card" content="summary_large_image" />`;
    writeFileSync(P + f, s.replace(BLOCK, `<!-- address -->${tags}\n    <!-- /address -->`).replace(/("@type": "SoftwareApplication",\n)(\s*"url": "[^"]*",\n)?/, (_, a) => a + (clear ? '' : `        "url": "${site}/",\n`)));
  }
  writeFileSync(P + 'robots.txt', read('robots.txt').replace(/\nSitemap:.*\n?/g, '').trimEnd() + (clear ? '\n' : `\n\nSitemap: ${site}/sitemap.xml\n`));
  if (clear) rmSync(P + 'sitemap.xml', { force: true });
  else writeFileSync(P + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.values(PAGES).map((p) => `  <url><loc>${site}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
  console.log(clear ? 'Address cleared.' : 'Address set to ' + site);
}
