export function getToken() {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem("token") || window.localStorage.getItem("token");
}

export function setToken(token, { remember = true } = {}) {
  const target = remember ? window.localStorage : window.sessionStorage;
  const other = remember ? window.sessionStorage : window.localStorage;
  other.removeItem("token");
  target.setItem("token", token);
}

export function clearToken() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("token");
  window.sessionStorage.removeItem("token");
}

export async function authFetch(input, init = {}) {
  const headers = new Headers(init.headers || {});
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, {
    credentials: init.credentials ?? "include",
    ...init,
    headers,
  });
}
