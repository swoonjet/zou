import type { SourceImage } from "../types.ts";

/**
 * To add a source: make a file next to this one that exports an ImageSource,
 * then add it to the list in index.ts. Nothing else needs to change.
 */
export type ImageSource = {
  id: string;
  name: string;
  /** False hides the source, e.g. when its key is missing. */
  enabled: () => boolean;
  search: (query: string, limit: number) => Promise<SourceImage[]>;
  /** Optional: read one of the source's own web addresses, e.g. to get "123" from ".../block/123". */
  idFromUrl?: (url: URL) => string | undefined;
  /** Optional: fetch one image by the source's own id. Works even when search needs a key. */
  lookup?: (id: string) => Promise<SourceImage | undefined>;
  /** Optional: images people have put together with this one, and where. */
  neighbours?: (id: string) => Promise<{ image: SourceImage; channel: string }[]>;
};
