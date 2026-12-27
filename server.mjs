import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createViteConfig } from './vite.config.mjs';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(process.env.LYRA_UI_REPO ?? path.join(rootDir, '../lyra-ui'));
const requireFromRepo = createRequire(path.join(repoDir, 'package.json'));
const { createServer } = await import(requireFromRepo.resolve('vite'));

function readAllTags() {
  const allJs = fs.readFileSync(path.join(repoDir, 'packages/lyra-ui/dist/all.js'), 'utf8');
  return [...allJs.matchAll(/components\/(lr-[a-z0-9-]+)\.js/g)].map(m => m[1]);
}

function readAllRegisteredEntries() {
  const regPath = path.join(repoDir, 'packages/lyra-ui/registrations.json');
  const seenTags = new Set();
  const entries = [];
  if (fs.existsSync(regPath)) {
    const reg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
    for (const item of reg.entries ?? []) {
      const tag = item.tag;
      const entry = item.entry;
      if (!tag || !entry || seenTags.has(tag)) continue;
      // Skip alternate registration modules that register the same tag (e.g. lr-agent-workspace-core -> lr-agent-workspace)
      const fileStem = path.basename(entry, '.js');
      if (fileStem !== tag) continue;
      seenTags.add(tag);
      entries.push({ tag, entry: `@aceshooting/lyra-ui/${entry.replace(/^\.\//, '')}` });
    }
    return entries.sort((a, b) => a.tag.localeCompare(b.tag));
  }
  const compDir = path.join(repoDir, 'packages/lyra-ui/dist/components');
  return fs
    .readdirSync(compDir)
    .filter(f => f.startsWith('lr-') && f.endsWith('.js') && f !== 'lr-agent-workspace-core.js')
    .sort()
    .map(f => {
      const tag = f.replace(/\.js$/, '');
      return { tag, entry: `@aceshooting/lyra-ui/components/${f}` };
    });
}

export async function startHarnessServer(port = 4179) {
  const config = createViteConfig();
  config.server.port = port;
  config.plugins = [
    ...(config.plugins ?? []),
    {
      name: 'lyra-harness-assets',
      resolveId(id) {
        if (id === 'virtual:lyra-all-registered') return '\0virtual:lyra-all-registered';
        return null;
      },
      load(id) {
        if (id !== '\0virtual:lyra-all-registered') return null;
        const allTagsSet = new Set(readAllTags());
        const extra = readAllRegisteredEntries().filter(e => !allTagsSet.has(e.tag));
        const lines = [
          "import '@aceshooting/lyra-ui/all.js';",
          ...extra.map(e => `import ${JSON.stringify(e.entry)};`),
          `export const REGISTERED_TAGS = ${JSON.stringify([...new Set([...allTagsSet, ...extra.map(e => e.tag)])].sort())};`,
        ];
        return lines.join('\n');
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/csp.html' || req.url?.startsWith('/csp.html?')) {
            res.setHeader(
              'Content-Security-Policy',
              "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws:;",
            );
          }
          next();
        });
        server.middlewares.use('/node_modules_lyra/theme.css', (_req, res) => {
          const css = fs.readFileSync(path.join(repoDir, 'packages/lyra-ui/dist/theme.css'), 'utf8');
          res.setHeader('content-type', 'text/css');
          res.end(css);
        });
        server.middlewares.use('/node_modules_lyra/docx-editor.css', (_req, res) => {
          const css = fs.readFileSync(path.join(repoDir, 'packages/lyra-docs/dist/docx/editor.css'), 'utf8');
          res.setHeader('content-type', 'text/css');
          res.end(css);
        });
        server.middlewares.use('/node_modules_lyra/map.css', (_req, res) => {
          const css = fs.readFileSync(path.join(repoDir, 'packages/lyra-map/dist/map.css'), 'utf8');
          res.setHeader('content-type', 'text/css');
          res.end(css);
        });
        server.middlewares.use('/api/tags.json', (_req, res) => {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(readAllTags()));
        });
        server.middlewares.use('/api/all-entries.json', (_req, res) => {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(readAllRegisteredEntries()));
        });
      },
    },
  ];
  const server = await createServer(config);
  await server.listen();
  const address = server.httpServer.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  return {
    server,
    url: `http://127.0.0.1:${actualPort}`,
    tags: readAllTags(),
    allEntries: readAllRegisteredEntries(),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url, tags } = await startHarnessServer(4179);
  console.log(`Lyra UI profiler harness listening on ${url} (${tags.length} components)`);
}
