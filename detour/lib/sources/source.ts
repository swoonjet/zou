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
};
