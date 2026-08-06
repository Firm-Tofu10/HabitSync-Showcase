/**
 * Global test setup.
 *
 * Component tests opt into the jsdom environment via a `@vitest-environment
 * jsdom` docblock. These polyfills are harmless in the default node
 * environment (guarded) and provide the browser APIs Recharts relies on.
 *
 * ## Recharts `width(0) and height(0)` warnings (expected in jsdom)
 *
 * Chart components use Recharts `ResponsiveContainer`, which measures its
 * parent via layout APIs (`getBoundingClientRect`, `ResizeObserver`). jsdom
 * does not perform CSS layout, so parent dimensions resolve to 0×0 and Recharts
 * logs a console warning.
 *
 * This is expected test noise — not an application defect. Charts render with
 * real dimensions in the browser where layout is available.
 *
 * **Do not mock ResponsiveContainer** to silence these warnings: that would
 * bypass the component under test and hide integration issues.
 *
 * **Fixed-size render wrappers** in individual tests do not help unless layout
 * measurement is also polyfilled (jsdom ignores percentage widths and does not
 * cascade computed heights). A future improvement could polyfill
 * `getBoundingClientRect` for elements with explicit inline heights, but that
 * changes which SVG nodes render (e.g. radar axis labels) and requires matching
 * test assertion updates.
 *
 * Component tests assert accessible roles/labels and DOM structure; they do
 * not validate pixel-perfect chart sizing.
 */

// ResizeObserver is used by Recharts' ResponsiveContainer. jsdom does not
// implement it, so provide a no-op shim.
if (typeof (globalThis as { ResizeObserver?: unknown }).ResizeObserver === 'undefined') {
  class ResizeObserverShim {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverShim
}

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
}
