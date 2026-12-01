import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node22",
  clean: true,
  // Общий пакет поставляется как TS-исходники, поэтому вшиваем его в сборку
  noExternal: ["@wscalc/game-data"],
});
