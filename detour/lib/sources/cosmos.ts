import type { ImageSource } from "./source.ts";

/**
 * Placeholder. Cosmos (cosmos.so) has no official public API that we know of,
 * and its terms forbid scrapers and crawlers, so this stays off. Images you
 * save from Cosmos by hand can be added to the library with a link back. If they publish one, write `search` and switch this on.
 */
export const cosmos: ImageSource = {
  id: "cosmos",
  name: "Cosmos",
  enabled: () => false,
  search: async () => [],
};
