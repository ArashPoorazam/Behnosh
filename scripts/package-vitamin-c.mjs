import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, textureCompress } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const input = process.argv[2];
if (!input)
  throw new Error("Pass the output directory from build-vitamin-c.py");
const output = new URL("../apps/web/public/assets/vitamin-c/", import.meta.url);
await mkdir(output, { recursive: true });

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
  });
await MeshoptEncoder.ready;
const model = await io.read(join(input, "vitamin-c.glb"));
await model.transform(
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  textureCompress({ encoder: sharp, targetFormat: "webp", quality: 92 }),
);
await io.write(fileURLToPath(new URL("bottle-v1.glb", output)), model);

for (const name of ["hero", "grain"]) {
  const file = `${name === "grain" ? "" : "bottle-"}${name}-v1.webp`;
  await sharp(join(input, `${name}.png`))
    .webp({ quality: 91, alphaQuality: 100 })
    .toFile(fileURLToPath(new URL(file, output)));
}
