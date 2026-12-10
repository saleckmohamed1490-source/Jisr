// ينسخ الواجهة إلى www/ ويضع رابط الخادم:  GIFTO_API=https://your-server.com npm run sync
const fs = require("fs"), path = require("path");
const api = (process.env.GIFTO_API || "").replace(/\/$/, "");
if (!/^https:\/\//.test(api)) { console.error("اضبط GIFTO_API=https://رابط-الخادم (https إلزامي)"); process.exit(1); }
const src = path.join(__dirname, "..", "static"), out = path.join(__dirname, "www");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "static"), { recursive: true });
fs.copyFileSync(path.join(src, "index.html"), path.join(out, "index.html"));
for (const f of ["logo.png", "favicon.png"]) fs.copyFileSync(path.join(src, f), path.join(out, "static", f));
fs.copyFileSync(path.join(src, "style.css"), path.join(out, "static", "style.css"));
fs.writeFileSync(path.join(out, "static", "config.js"), `window.GIFTO_API=${JSON.stringify(api)};\n`);
console.log("www جاهز ->", api);
