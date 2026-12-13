const fs = require("node:fs");
fs.mkdirSync("public/v2", { recursive: true });
fs.copyFileSync("v2/index.html", "public/v2/index.html");
// Expose only selectors inside the generated game closure. Never edit the server bundle.
const src = fs.readFileSync("lib/engine.js", "utf8");
if (!src.includes("return {get:()=>s")) throw Error("Adapter v2 à vérifier");
require("esbuild").buildSync({
  stdin: {
    contents:
      src.replace(
        "return {get:()=>s",
        "return {cashIcon,site,spawn,watchCells,vehicles,CASH,W,ARMURES,accessories,area,molotovArea,arrows,icons,get:()=>s",
      ) +
      "\n" +
      fs.readFileSync("v2/main.ts", "utf8"),
    loader: "ts",
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  outfile: "public/v2/app.js",
});
