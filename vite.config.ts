import { cpSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

const pages = [
  "index.html",
  "appmarket.html",
  "test.html",
  "app/apphomepage3.0.html",
  "games/ymdda.html",
  "manager/toolsandcards.html",
  "tools/aifood.html",
  "tools/babycomehome.html",
  "tools/freebooks.html",
  "tools/mbsh.html",
  "tools/oldcamera.html",
  "tools/qrcode.html",
  "tools/railwayswz.html",
  "tools/railwaywxfw.html",
  "tools/ruler.html",
  "tools/sdnote.html",
  "tools/shortvideo.html",
  "tools/sjsc.html",
  "tools/southparktw.html",
  "tools/translate.html",
  "tools/tsos.html",
  "tools/tvradio.html",
  "tools/tvradio2.html",
  "tools/universebirthday.html",
  "tools/videoplayer.html",
  "tools/wallpaper.html",
  "tools/weather.html",
  "tools/egg/call.html"
];

const staticFiles = [
  "assets",
  "images",
  "manifest.json",
  "service-worker.js",
  "IMG_20250308_002400.png",
  "IMG_SEGMENT_20250306_174249.png",
  "bgm.mp3",
  "djs.mp4",
  "icon.png",
  "shan.mp3"
];

export default defineConfig({
  plugins: [
    react(),
    {
      name: "preserve-existing-static-files",
      closeBundle() {
        for (const file of staticFiles) {
          cpSync(resolve(root, file), resolve(root, "dist", file), { recursive: true });
        }
      }
    }
  ],
  build: {
    rollupOptions: {
      input: Object.fromEntries(
        pages.map((page) => [page.replace(/\.html$/, "").replaceAll("/", "-"), resolve(root, page)])
      )
    }
  }
});
