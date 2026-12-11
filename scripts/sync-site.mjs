import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { landingProject } from '../editor/landing-project.mjs';

const root = new URL('../', import.meta.url);
const aiInstructions = (await readFile(new URL('instructions.txt', root), 'utf8')).trim().replace(/^UI Design Editor: instructions for AI assistants\s*\n+/, '');
export const origin = 'https://uidesigneditor.com';
export const pages = [
  { path: '/', file: 'index.html', source: 'editor/inspector-tabs.html', title: 'UI Design Editor | Free mockup tool', description: 'A simple and free ui design tool. Select, cut, move and resize. Work together with your AI. No signup.' },
  { path: '/about/', file: 'about/index.html', source: 'site/about.html', title: 'About UI Design Editor', description: 'Free UI design tool. No signup. A canvas for your AI. Share your work.' },
  { path: '/privacy-policy/', file: 'privacy-policy/index.html', source: 'site/privacy-policy.html', title: 'Privacy policy | UI Design Editor', description: 'How UI Design Editor saves your work, shares it through links and handles your data.' },
];
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const header = `<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header"><a class="brand" href="/"><img src="/assets/icon.svg" alt="" width="25" height="25">uidesigneditor.com</a><nav class="site-nav" aria-label="Main"><a class="nav-editor" href="/">Open editor</a></nav></header>`;
function structuredData(page) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': origin + '/#website', name: 'UI Design Editor', alternateName: 'uidesigneditor.com', url: origin + '/', inLanguage: 'en' },
      { '@type': 'WebApplication', '@id': origin + '/#app', name: 'UI Design Editor', url: origin + '/', description: pages[0].description, applicationCategory: 'DesignApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript and browser storage.', isAccessibleForFree: true, image: origin + '/assets/social-card.jpg', featureList: ['Move and resize screen items', 'Edit text, shapes, icons and pictures', 'Save and share drafts', 'Copy a full HTML draft with pictures', 'Save a PNG screenshot'] },
      { '@type': 'WebPage', '@id': origin + page.path + '#page', url: origin + page.path, name: page.title, description: page.description, inLanguage: 'en', isPartOf: { '@id': origin + '/#website' }, about: { '@id': origin + '/#app' }, ...(page.path === '/' ? { mainEntity: { '@id': origin + '/#app' } } : {}) },
    ],
  };
}
export function metadata(page, { index = true, schema = true } = {}) {
  return `<title>${escape(page.title)}</title>
<meta name="description" content="${escape(page.description)}">
<meta name="robots" content="${index ? 'index,follow,max-image-preview:large' : 'noindex,follow'}">
<link rel="canonical" href="${origin + page.path}">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="describedby" href="${origin}/instructions.txt" type="text/plain" title="AI guide: WebMCP site tools; start with read_design">
<link rel="describedby" href="/llms.txt" type="text/plain">
<meta property="og:type" content="website">
<meta property="og:site_name" content="UI Design Editor">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="${escape(page.title)}">
<meta property="og:description" content="${escape(page.description)}">
<meta property="og:url" content="${origin + page.path}">
<meta property="og:image" content="${origin}/assets/social-card.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="720">
<meta property="og:image:alt" content="Free UI mockup tool. No accounts. Select, cut, move, resize. Connect your AI.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escape(page.title)}">
<meta name="twitter:description" content="${escape(page.description)}">
<meta name="twitter:image" content="${origin}/assets/social-card.jpg">
<meta name="twitter:image:alt" content="Free UI mockup tool. No accounts. Select, cut, move, resize. Connect your AI.">
${schema ? `<script type="application/ld+json">\n${JSON.stringify(structuredData(page), null, 2)}\n</script>` : ''}`;
}
function document(page, body, options) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#151517">
${metadata(page, options)}
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>
${header}
${body.trim()}
</body>
</html>
`;
}
// These pages use a small set of HTML tags. Keep their text available without scripts.
function markdown(body) {
  return body.replace(/<figure\b[\s\S]*?<\/figure>/g, '')
    .replace(/<span\b[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/span>/g, '')
    .replace(/<img\b[^>]*alt="([^"]*)"[^>]*>/g, '$1')
    .replace(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/g, (_, level, text) => '\n\n' + '#'.repeat(Number(level)) + ' ' + text.replace(/<br\s*\/?>/g, ' ') + '\n\n')
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (_, href, text) => `[${text.trim()}](${new URL(href, origin).href})`)
    .replace(/<strong>([\s\S]*?)<\/strong>/g, '**$1**')
    .replace(/<li>/g, '\n- ').replace(/<dt>/g, '\n- ').replace(/<\/dt>\s*<dd>/g, ': ')
    .replace(/<\/(p|section|header|ul|dl)>/g, '\n\n').replace(/<\/div>/g, '\n').replace(/<br\s*\/?>/g, '\n')
    .replace(/\)\[/g, ') [')
    .replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"')
    .replace(/[ \t]+/g, ' ').replace(/\n /g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
const textPages = [];
for (const page of pages) {
  let body = await readFile(new URL(page.source, root), 'utf8');
  if (page.path === '/') body = [...body.matchAll(/<section class="(?:inspector-info|codex-prompt)"[^>]*>([\s\S]*?)<\/section>/g)].map(([, content]) => content).join('\n');
  await mkdir(new URL('./', new URL(page.file, root)), { recursive: true });
  if (page.path !== '/') await writeFile(new URL(page.file, root), document(page, body));
  const text = markdown(body);textPages.push(text);
}
await writeFile(new URL('robots.txt', root), `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(new URL('sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(page => `  <url><loc>${origin + page.path}</loc></url>`).join('\n')}\n</urlset>\n`);
const llmSections = [textPages[0], `## For AI assistants\n\n${aiInstructions}\n`, ...textPages.slice(1)];
await writeFile(new URL('llms.txt', root), `# UI Design Editor\n\nSource: ${origin}/\n\n${llmSections.join('\n---\n\n')}`);
for (const file of ['llms-full.txt', 'index.md', 'guide/index.md']) await rm(new URL(file, root), { force: true });
const errorPage = { path: '/404.html', title: 'Page not found | UI Design Editor', description: 'This page does not exist. Open UI Design Editor.' };
await writeFile(new URL('404.html', root), document(errorPage, '<main id="main" class="error"><p class="eyebrow">404</p><h1>Page not found.</h1><a class="button primary" href="/">Open editor</a></main>', { index: false, schema: false }));
const drafts = [
  ['dark-library-layout', 'Library layout editor', 'Edit the UI design. Draw a rectangle to select items and move them around and resize them.'],
  ['dark-chapter-layout', 'Chapter layout editor', 'Edit a chapter list with text, icons and shapes. Move and resize items and keep the draft in your browser.'],
  ['dark-add-layout', 'Upload screen editor', 'Edit an upload screen, add pictures and arrange screen items. Keep the draft in your browser or copy a full HTML file.'],
];
for (const [name, title, description] of drafts) {
  const file = new URL(`drafts/${name}/index.html`, root);
  let html = await readFile(file, 'utf8');
  const block = `<!-- BEGIN SITE META -->\n${metadata({ path: `/drafts/${name}/`, title: title + ' | UI Design Editor', description }, { index: false, schema: false })}\n<!-- END SITE META -->`;
  if (html.includes('<!-- BEGIN SITE META -->')) html = html.replace(/<!-- BEGIN SITE META -->[\s\S]*?<!-- END SITE META -->/, block);
  else html = html.replace(/<meta name="robots"[^>]*>\s*<title>[^<]*<\/title>/, block);
  await writeFile(file, html);
}
const editorFile = new URL('index.html', root);
let editorHome = await readFile(editorFile, 'utf8');
const exportActions = '<div class="export-actions"><button id="screenshot" title="Save a PNG of the design">Screenshot</button><button data-copy-html>Copy HTML</button><button id="copy">Copy layout</button><button type="button" id="project-share" class="primary" title="Copy a link to this project" hidden>Copy link</button></div>';
editorHome = editorHome.replace(/<div class="export-actions">[\s\S]*?<\/div>/, () => exportActions);
const librarySource = await readFile(new URL('drafts/dark-library-layout/index.html', root), 'utf8');
const libraryOriginal = librarySource.match(/function original\(\) \{[\s\S]*?\n\}/)[0];
const libraryUpdates = librarySource.slice(librarySource.indexOf('// Update older saved drafts'), librarySource.indexOf('function remember('));
const libraryLayout = runInNewContext(`const round=value=>Math.round(value*10)/10;\n${libraryOriginal}\nlet state=original();\n${libraryUpdates}\nJSON.stringify(state);`);
const starterProjects = [await landingProject(), {id:'player',name:'Player',layout:null}, {id:'library',name:'Library',layout:JSON.parse(libraryLayout)}];
const projects = JSON.stringify({version:1,active:'landing',projects:starterProjects}).replaceAll('<', '\\u003c');
const projectData = `<script type="application/json" id="initial-projects">${projects}</script>`;
if (editorHome.includes('id="initial-projects"')) editorHome = editorHome.replace(/<script type="application\/json" id="initial-projects">[\s\S]*?<\/script>/, () => projectData);
else editorHome = editorHome.replace('<script type="application/json" id="initial-layout">', () => projectData + '\n<script type="application/json" id="initial-layout">');
const projectCode = '// BEGIN LOCAL PROJECTS\n' + (await readFile(new URL('editor/projects.js', root), 'utf8')).trimEnd() + '\n// END LOCAL PROJECTS';
if (editorHome.includes('// BEGIN LOCAL PROJECTS\n')) editorHome = editorHome.replace(/\/\/ BEGIN LOCAL PROJECTS\n[\s\S]*?\/\/ END LOCAL PROJECTS/, () => projectCode);
else editorHome = editorHome.replace(/^const STORAGE=[^\n]+/m, () => projectCode);
editorHome = editorHome.replace('let state=original(),selected=', 'let state=localProjectLayout(activeProject),selected=');
editorHome = editorHome.replace(/^try \{ const saved=JSON.parse\(localStorage.getItem\(STORAGE\)[^\n]+\n/m, '');
const pageIcon = '<svg viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M9.5 1.5H3a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6L9.5 1.5Z"/><path d="M9 1.5V6h5M5 10h6M5 13h4"/></svg>';
const deleteIcon = '<svg viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M2 4.5h12M6 4.5v-2h4v2M3.5 4.5l.7 11h7.6l.7-11M6.5 7v6M9.5 7v6"/></svg>';
const newProjectIcon = '<svg viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M8 3v12M2 9h12"/></svg>';
const spaceControls = (await readFile(new URL('editor/space.html', root), 'utf8')).trimEnd();
editorHome = editorHome.replace(/<nav class="project-pages" id="editor-pages"[\s\S]*?<\/nav>/, `<nav class="project-pages" id="editor-pages" aria-labelledby="project-pages-title">\n      ${spaceControls}\n      <div class="project-pages-head"><h2 id="project-pages-title">Projects</h2><button type="button" class="project-remove-all" id="project-remove-all">Remove all</button></div>\n      <button type="button" class="project-page project-new" id="project-new">${newProjectIcon}<span>New Project</span></button>\n      <div class="project-page-list">\n${starterProjects.map(({id,name}) => `        <div class="project-page-row" data-project-row="${id}"><button type="button" class="project-page" data-project="${id}"${id === 'landing' ? ' aria-current="page"' : ''}>${pageIcon}<span>${name}</span></button><button type="button" class="project-delete" data-delete-project="${id}" aria-label="Delete ${name}" title="Delete ${name}">${deleteIcon}</button></div>`).join('\n')}\n      </div>\n    </nav>`);
const projectStyles = '<style data-projects>\n' + (await readFile(new URL('editor/projects.css', root), 'utf8')).trimEnd() + '\n</style>';
if (editorHome.includes('<style data-projects>')) editorHome = editorHome.replace(/<style data-projects>[\s\S]*?<\/style>/, () => projectStyles);
else editorHome = editorHome.replace('</head>', projectStyles + '\n</head>');
const projectDialog = '<!-- BEGIN PROJECT DELETE -->\n' + (await readFile(new URL('editor/project-delete-dialog.html', root), 'utf8')).trimEnd() + '\n<!-- END PROJECT DELETE -->';
if (editorHome.includes('<!-- BEGIN PROJECT DELETE -->')) editorHome = editorHome.replace(/<!-- BEGIN PROJECT DELETE -->[\s\S]*?<!-- END PROJECT DELETE -->/, () => projectDialog);
else editorHome = editorHome.replace('<script type="application/json" id="initial-projects">', () => projectDialog + '\n<script type="application/json" id="initial-projects">');
if (!editorHome.includes('save();renderProjects();}')) editorHome = editorHome.replace(/^(function render\(\)\{[^\n]*)save\(\);\}/m, '$1save();renderProjects();}');
if (!editorHome.includes('cleanPictureExport(doc);exportProjects(doc);')) editorHome = editorHome.replace('cleanPictureExport(doc);', 'cleanPictureExport(doc);exportProjects(doc);');
if (!editorHome.includes('await projectsReady;await navigator.clipboard.writeText(exportHtml())')) editorHome = editorHome.replace('await navigator.clipboard.writeText(exportHtml())', 'await projectsReady;await navigator.clipboard.writeText(exportHtml())');
editorHome = editorHome.replace("downloadBlob(blob,'player-design.png');", "downloadBlob(blob,activeProject+'-design.png');");
if (!editorHome.includes('const projectsReady=initializeProjects();')) editorHome = editorHome.replace('syncToolLayout();render();', 'syncToolLayout();render();\nconst projectsReady=initializeProjects();');
editorHome = editorHome.replace(/<!-- BEGIN SPACE -->[\s\S]*?<!-- END SPACE -->\n?/g, '');
const spaceScript = '<!-- BEGIN SPACE -->\n<script data-editor-space>\n' + (await readFile(new URL('editor/space.js', root), 'utf8')).trimEnd() + '\n</script>\n<!-- END SPACE -->\n';
editorHome = editorHome.replace('<!-- BEGIN WEBMCP -->', () => spaceScript + '<!-- BEGIN WEBMCP -->');
if (!editorHome.includes('spaceClient?.changed();savePictureDraft')) editorHome = editorHome.replace('savePictureDraft(stored);', 'spaceClient?.changed();savePictureDraft(stored);');
editorHome = editorHome.replace(/<!-- BEGIN SITE META -->[\s\S]*?<!-- END SITE META -->/, `<!-- BEGIN SITE META -->\n${metadata(pages[0])}\n<!-- END SITE META -->`);
for (const name of ['dark-library-layout', 'dark-chapter-layout', 'dark-add-layout']) editorHome = editorHome.replaceAll(`href="../${name}/"`, `href="/drafts/${name}/"`);
await writeFile(editorFile, editorHome);
console.log('Updated public pages, editor metadata and crawler files.');
