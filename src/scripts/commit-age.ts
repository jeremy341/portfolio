// Says how long ago the newest commit was. The page carries its date; the age is worked out
// here, because it keeps growing after the site is built.
const units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]] as const;
for (const stamp of document.querySelectorAll<HTMLTimeElement>("[data-ago]")) {
  const seconds = (new Date(stamp.dateTime).getTime() - Date.now()) / 1000;
  const [unit, size] = units.find(([, length]) => Math.abs(seconds) >= length) ?? (["minute", 60] as const);
  stamp.textContent = new Intl.RelativeTimeFormat(document.documentElement.lang, { numeric: "auto" }).format(Math.round(seconds / size), unit);
}
