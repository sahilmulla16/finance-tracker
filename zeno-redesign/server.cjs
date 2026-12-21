const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const mime = {
  ".js": "text/javascript",
  ".png": "image/png",
  ".css": "text/css",
  ".html": "text/html",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".ico": "image/x-icon",
};
const root = path.resolve("dist");
http
  .createServer((req, res) => {
    let file;
    try {
      file = path.resolve(
        root,
        "." + decodeURIComponent(req.url.split("?")[0] || "/"),
      );
    } catch {
      res.writeHead(400);
      return res.end();
    }
    if (file === root) file += "/index.html";
    if (
      !file.startsWith(root + "/") ||
      !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
    ) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader(
      "Content-Type",
      mime[path.extname(file)] || "application/octet-stream",
    );
    res.setHeader("Cache-Control", "no-cache");
    fs.createReadStream(file).pipe(res);
  })
  .listen(3000, "0.0.0.0");
