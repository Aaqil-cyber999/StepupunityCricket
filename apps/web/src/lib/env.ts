/** Compile-time switch for the GitHub Pages build, which has no API server. */
export const IS_STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === "true"
