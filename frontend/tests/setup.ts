import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has <dialog> but not its methods, and the redesign uses them for "How to play" and the
// enlarged screenshot. This is just enough of the browser's behaviour for the tests: open/close
// toggle the `open` attribute, and close() fires the same `close` event the browser does.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  if (!this.open) return
  this.open = false
  this.dispatchEvent(new Event('close'))
}

afterEach(() => {
  // Without Vitest's globals, Testing Library can't register its own cleanup, so every test
  // unmounts what it rendered here - otherwise one test's screen would leak into the next.
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})
