// SKYLINE COURIER entry program (Node 22+, standard library only).
// The game itself is this directory's game/ folder: plain static files
// a desktop browser loads offline, no library and no network request.
// This program copies game/ and screenshots/ beside this file into
// the output directory and writes dossier.json there, the summary the
// judge reads, using the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const SKYLINE_COURIER = "SKYLINE COURIER";
const rootDir = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function main() {
  console.log(`Building the dossier for ${SKYLINE_COURIER} into ${outputDir}`);
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(rootDir, "game"), join(outputDir, "game"), { recursive: true });
  mkdirSync(join(outputDir, "screenshots"), { recursive: true });
  if (existsSync(join(rootDir, "screenshots"))) {
    cpSync(join(rootDir, "screenshots"), join(outputDir, "screenshots"), { recursive: true });
  }
  // The scorer's own caps: only text_max_bytes shapes the bytes; the
  // others refuse an entry the scorer would refuse — more than 4
  // screenshots or one over 256 KiB, more than 993 files in game/ or
  // 48 MiB of game files in all, or a path under game/ over 1000 bytes.
  const dossierCaps = {
    game_max_bytes: 50331648,
    game_max_files: 993,
    game_path_max_bytes: 1000,
    screenshots: { max: 4, max_bytes: 262144 },
    text_max_bytes: 163840,
  };
  const bytes = buildDossier(outputDir, dossierCaps);
  writeFileSync(join(outputDir, "dossier.json"), bytes);
  console.log(`Wrote dossier.json (${bytes.length} bytes) for ${SKYLINE_COURIER}`);
}

main();
