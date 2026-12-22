import type { NextConfig } from "next";

const config: NextConfig = {
  // These run on the server as ordinary packages; Next should not bundle them.
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "sharp"],
  devIndicators: false,
  turbopack: { root: import.meta.dirname },
};
export default config;
