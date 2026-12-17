"use strict";

// Pure helpers for choosing screens. Kept free of Electron imports so they
// can be unit-tested with plain Node.

/**
 * Pick the display for the customer screen: any display that is not the
 * primary one. Prefer the display to the RIGHT of the primary, then the
 * nearest one. Returns null when only one display is connected.
 */
function pickCustomerDisplay(displays, primary) {
  if (!Array.isArray(displays) || !primary) return null;
  const others = displays.filter((d) => d && d.id !== primary.id);
  if (others.length === 0) return null;
  const right = others
    .filter((d) => d.bounds.x >= primary.bounds.x + primary.bounds.width)
    .sort((a, b) => a.bounds.x - b.bounds.x);
  if (right.length > 0) return right[0];
  const centre = (d) => ({
    x: d.bounds.x + d.bounds.width / 2,
    y: d.bounds.y + d.bounds.height / 2,
  });
  const p = centre(primary);
  return others
    .slice()
    .sort((a, b) => {
      const ca = centre(a);
      const cb = centre(b);
      return Math.hypot(ca.x - p.x, ca.y - p.y) - Math.hypot(cb.x - p.x, cb.y - p.y);
    })[0];
}

/** True when a URL belongs to the Sumakto site the app is pointed at. */
function isSameSite(url, baseUrl) {
  try {
    return new URL(url).origin === new URL(baseUrl).origin;
  } catch {
    return false;
  }
}

module.exports = { pickCustomerDisplay, isSameSite };
