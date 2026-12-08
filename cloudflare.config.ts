import { bindings, defineConfig, defineWorker } from "cf/config";
import { createWorkersResponseStoreSelfContainedConfig } from "@vinext/cloudflare/cache/config";

const cache = await createWorkersResponseStoreSelfContainedConfig({
   worker: "probability-analysis",
   bucket: "probability-analysis-cache-bodies",
});

export default defineConfig({
  worker: defineWorker({
    ...cache,
    name: "probability-analysis",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-03",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ...cache.env,
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
    },
    exports: { ...cache.exports },
  }),
});
