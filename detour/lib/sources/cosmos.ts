import type { ImageSource } from "./source.ts";

/**
 * Placeholder. Cosmos (cosmos.so) has no official public API that we know of,
 * and we don't scrape. If they publish one, write `search` and switch this on.
 */
export const cosmos: ImageSource = {
  id: "cosmos",
  name: "Cosmos",
  enabled: () => false,
  search: async () => [],
};
