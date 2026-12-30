/** False when the visitor has asked for less motion. */
export const motionAllowed = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
