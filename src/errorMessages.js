/**
 * errorMessages.js
 * ------------------
 * Turns raw browser/camera errors into messages a non-technical visitor
 * can actually act on.
 */

export function describeCameraError(error) {
  const name = error?.name || "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Camera access was denied. Allow the camera permission in your browser's site settings, then reload the page.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No camera was found on this device.";
    case "NotReadableError":
    case "TrackStartError":
      return "Your camera is already in use by another app or browser tab. Close it and try again.";
    case "OverconstrainedError":
      return "Your camera doesn't support the requested video settings.";
    case "SecurityError":
      return "Camera access requires a secure connection (HTTPS) or localhost.";
    case "AbortError":
      return "Camera access was interrupted. Try again.";
    default:
      if (error?.message) return error.message;
      return "Could not access the camera. Check your browser's camera permissions and try again.";
  }
}

export function describeModelLoadError(error, isOnline = typeof navigator !== "undefined" ? navigator.onLine : true) {
  if (!isOnline) {
    return "You appear to be offline and the tracking model isn't cached yet. Connect to the internet once to load it -- after that, it works offline.";
  }
  return `Could not load the tracking model: ${error?.message || "unknown error"}. Check your connection and try again.`;
}
