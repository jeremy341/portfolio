// Copies of the site's own screenshots on Hack Club's CDN. tools/cdn-upload.mjs uploads them and
// writes cdn.json; a picture that isn't listed there comes from the site itself.
import copies from "./cdn.json";

const listed: Record<string, { url: string; sha256: string }> = copies;

/** Where to load a file of public/ from, given its address on the site ("/previews/x.webp"). */
export const asset = (path: string) => listed[path]?.url ?? path;
