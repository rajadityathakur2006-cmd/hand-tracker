/**
 * browserSupport.js
 * -------------------
 * Feature-detects what this app needs before attempting to load
 * anything, so unsupported browsers get a clear message immediately
 * instead of a confusing failure mid-load.
 */

export function checkBrowserSupport(
  env = {
    hasWebAssembly: typeof WebAssembly !== "undefined",
    hasMediaDevices:
      typeof navigator !== "undefined" && !!navigator.mediaDevices && !!navigator.mediaDevices.getUserMedia,
    isSecureContext: typeof window !== "undefined" ? window.isSecureContext : true,
  }
) {
  const issues = [];
  if (!env.hasWebAssembly) issues.push("WebAssembly");
  if (!env.hasMediaDevices) issues.push("camera access (getUserMedia)");
  if (!env.isSecureContext) issues.push("a secure connection (HTTPS or localhost)");

  return { supported: issues.length === 0, issues };
}

export function formatSupportMessage(result) {
  if (result.supported) return "";
  return `This browser is missing: ${result.issues.join(", ")}. Try a recent version of Chrome, Edge, Firefox, or Safari, served over HTTPS or localhost.`;
}
