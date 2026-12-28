export function isSnapAvailable() {
  return typeof window !== "undefined" && !!window.snap?.pay;
}

export function payWithSnap(token, callbacks = {}) {
  if (!token) return false;
  if (!isSnapAvailable()) return false;

  window.snap.pay(token, {
    onSuccess: (result) => callbacks.onSuccess?.(result),
    onPending: (result) => callbacks.onPending?.(result),
    onError: (result) => callbacks.onError?.(result),
    onClose: () => callbacks.onClose?.(),
  });
  return true;
}
