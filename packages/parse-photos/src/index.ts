import path from "node:path";
import { fileURLToPath } from "node:url";
import { processImages } from "./utils.js";
import { loadImageData, saveImageData } from "./data.js";

const homeCoordinates = [-77.01011939679307, 38.8898568078552] as const;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const imagesDir = path.resolve(__dirname, "../images");

async function run() {
  const { images: previous } = await loadImageData();
  const results = await processImages(imagesDir, homeCoordinates, {
    previous,
    retryUnknown: process.argv.includes("--retry-unknown"),
  });
  console.log("Altitude Stats:", results.altitudeStats);
  console.log(
    "Final Results:",
    results.countryTotals,
    results.usTotals,
    results.distanceTraveled,
  );
  await saveImageData(results);
  console.log("Data saved to images.json");
}

run().catch((error) => {
  console.error("Error processing images:", error.message);
  process.exitCode = 1;
});
