const fs = require("fs");
fs.writeFileSync(
  "dist/index.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>CaseFlow • Personal Edition</title><style>' +
    fs.readFileSync("style.css") +
    '</style><div id="root"></div><script>' +
    fs
      .readFileSync("dist/app.js", "utf8")
      .replaceAll("</script", "<\\/script") +
    "</script></html>",
);
