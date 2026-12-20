import { randomUUID } from "node:crypto";

export async function smoke(origin) {
  function check(ok, label) {
    if (!ok) throw new Error(label);
    console.log("PASS", label);
  }
  async function request(path, body) {
    const response = await fetch(origin + path, {
      redirect: "manual", signal: AbortSignal.timeout(90000),
      ...(body && { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error(path.split("?")[0] + " HTTP " + response.status);
    return response;
  }
  for (const [path, title] of [["/en/diagnosis", "Free Big Five Personality Test"], ["/en/login", "Sign in"], ["/en/friend/demo", "Describe a friend"]]) {
    const html = await (await request(path)).text();
    check(html.includes(title) && !html.includes("NEXT_HTTP_ERROR_FALLBACK"), path);
  }
  const email = "qa-" + randomUUID() + "@example.test";
  const { preview, challenge } = await (await request("/api/auth/request-magic-link", { email, locale: "en" })).json();
  check(preview && challenge, "local sign-in");
  const { mails } = await (await request("/api/dev/login-mail")).json();
  const mail = mails.find(m => m.id === challenge && m.email === email);
  check(mail?.code?.length === 6, "local inbox");
  const html = await (await request("/api/dev/login-mail?id=" + challenge)).text();
  check(html.includes('<html lang="en">') && html.includes("Your sign-in code") && html.includes(mail.code) && html.includes("locale=en"), "English email");
  const result = await (await request("/api/auth/verify-code", { email, challenge, code: mail.code, locale: "en" })).json();
  check(result.preview && result.redirect.startsWith("/en/me/preview?") && result.redirect.includes("previewProduct=full_access"), "English demo redirect");
  const replay = await fetch(origin + "/api/auth/verify-code", {
    method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000),
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ email, challenge, code: mail.code, locale: "en" }),
  });
  check(replay.status === 400 && (await replay.json()).error === "invalid_code", "reject reused code");
  const page = await (await request(result.redirect)).text();
  check(page.includes("Alice Personalities") && !/NEXT_HTTP_ERROR_FALLBACK|NEXT_REDIRECT|<template data-dgst=/.test(page), "English result preview");
}
