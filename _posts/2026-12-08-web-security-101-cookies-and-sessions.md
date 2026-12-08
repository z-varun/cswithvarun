---
layout: post
title: "Web Security 101: Cookies and Sessions"
date: 2026-12-08 23:09:00 +0530
tags: [Cybersecurity, Web Security, Web Security 101, Cookies, Sessions]
description: "How a site keeps you signed in with a session cookie, what the Domain, Path, Secure, HttpOnly and SameSite attributes each limit, why cookies don't follow the same-origin policy, and what a server must do when a session starts, changes privilege and ends."
excerpt: "How a site keeps you signed in with a session cookie, what the Domain, Path, Secure, HttpOnly and SameSite attributes each limit, why cookies don't follow the same-origin policy, and what a server must do when a session starts, changes privilege and ends."
series: web-security-101
---

*Previously in this series: [Web Security 101: Origins and the Same-Origin Policy](/blog/2026/12/08/web-security-101-origins-same-origin-policy/), on what an origin is and what the same-origin policy blocks and allows.*

HTTP keeps no memory between requests, yet a site knows it is still you on the next page after you sign in. The usual way is a **session cookie**: a value the server hands to the browser once and the browser sends back with every later request.

That value is worth as much as the sign-in itself. This post covers what a session cookie should hold, what each cookie attribute limits, where cookies don't follow the same-origin policy, and what the server has to do when a session starts, changes and ends.

## A Session Is a Secret the Browser Sends Back

[Networking 101: HTTP and HTTPS, What a Request Carries](/blog/2026/12/08/networking-101-http-and-https/) introduced the mechanism: the server sends a `Set-Cookie` header, and the browser returns the cookie in a `Cookie` header on later requests ([RFC 6265 §4.1 and §4.2](https://www.rfc-editor.org/rfc/rfc6265.html#section-4.1)).

What goes in that cookie? [RFC 6265 §8.4](https://www.rfc-editor.org/rfc/rfc6265.html#section-8.4): "Instead of storing session information directly in a cookie (where it might be exposed to or replayed by an attacker), servers commonly store a nonce (or "session identifier") in a cookie." The account, its roles and the session's expiry stay on the server, looked up by that identifier.

[NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html#sesscookies), part of NIST's Digital Identity Guidelines, describes the cookie's role in §5.1.1: "Cookies are not authenticators but are suitable as short-term secrets for the duration of a session." The same section says session cookies "SHOULD contain only an opaque string (e.g., a session identifier) and SHALL NOT contain cleartext personal information."

The identifier has to be impossible to guess and say nothing about the user:

- [SP 800-63B-4 §5.1](https://pages.nist.gov/800-63-4/sp800-63b.html#bindings): session secrets "are established using input from an approved random bit generator, as described in Sec. 3.2.12, and are at least 64 bits in length."
- The [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#session-id-content-or-value): "The session ID content (or value) must be meaningless to prevent information disclosure attacks".

A session cookie works like a key card: anyone who presents it gets in. That is why the attributes below limit where it travels and who can read it.

## The Attributes, One Job Each

After its name and value, a `Set-Cookie` header carries attributes. Each does one job, and each has a limit:

| Attribute | What it does | What it doesn't do |
| --- | --- | --- |
| `Domain` | Widens the cookie to the named domain and its subdomains | Narrow the cookie: leaving it out is narrower |
| `Path` | Sends the cookie only to matching paths | Isolate paths from each other for security |
| `Secure` | Sends the cookie only over a secure channel such as HTTPS | Encrypt the cookie |
| `HttpOnly` | Hides the cookie from page scripts | Stop injected script from running or sending requests |
| `SameSite` | With `Strict` or `Lax`, holds the cookie back from cross-site requests | Replace other defenses against cross-site requests |

The sources, one by one:

- **Domain.** [RFC 6265 §4.1.2.3](https://www.rfc-editor.org/rfc/rfc6265.html#section-4.1.2.3): with `Domain=example.com`, the browser sends the cookie "to example.com, www.example.com, and www.corp.example.com." And: "If the server omits the Domain attribute, the user agent will return the cookie only to the origin server."
- **Path.** "Although seemingly useful for isolating cookies between different paths within a given host, the Path attribute cannot be relied upon for security" ([§4.1.2.4](https://www.rfc-editor.org/rfc/rfc6265.html#section-4.1.2.4)).
- **Secure.** The browser "will include the cookie in an HTTP request only if the request is transmitted over a secure channel" ([§4.1.2.5](https://www.rfc-editor.org/rfc/rfc6265.html#section-4.1.2.5)), and the attribute "protects only the cookie's confidentiality."
- **HttpOnly.** It "instructs the user agent to omit the cookie when providing access to cookies via "non-HTTP" APIs (such as a web browser API that exposes cookies to scripts)" ([§4.1.2.6](https://www.rfc-editor.org/rfc/rfc6265.html#section-4.1.2.6)).
- **SameSite.** Defined in [the draft that will replace RFC 6265](https://datatracker.ietf.org/doc/draft-ietf-httpbis-rfc6265bis/), §4.1.2.7: it "limits the scope of the cookie such that it will only be attached to requests if those requests are same-site". With `Strict`, the cookie goes only with same-site requests; with `Lax`, also with "cross-site" top-level navigations; with `None`, it is "sent with same-site and cross-site requests". The `Lax` exception covers only navigations that "use a "safe" (in the [HTTP] sense) HTTP method" (§5.6.7.1), such as following a link. The same section is clear about its reach: `Lax` "provides reasonable defense in depth against CSRF attacks that rely on unsafe HTTP methods (like POST), but does not offer a robust defense against CSRF as a general category of attack". Post 4 covers the rest.

"Same-site" is the looser idea from post 1: scheme plus registrable domain, so `www.shop.example` and `api.shop.example` are same-site though they are different origins.

> [!NOTE]
> "HttpOnly prevents XSS" is wrong: injected script still runs, and can still send requests that carry the cookie, as the user. "Secure encrypts the cookie" is wrong too: HTTPS does the encrypting; Secure only decides when the cookie may be sent.

What if a cookie has no `SameSite` attribute? The draft treats it as "Default", and lets a browser apply a looser mode to cookies that "did not explicitly specify a SameSite attribute" and were created recently (§5.6.7.2). The draft leaves browsers room to differ here, so set SameSite explicitly; don't rely on a browser's default.

**Expiry.** A cookie with neither `Expires` nor `Max-Age` is a session cookie: the browser removes it when "the current session is over" (as defined by the user agent) ([RFC 6265 §5.3](https://www.rfc-editor.org/rfc/rfc6265.html#section-5.3)). That isn't a timeout the server can count on. The OWASP cheat sheet warns that "Browsers with session restore can retain session cookies after they close", and SP 800-63B-4 §5.1.1 says a cookie's expiry "SHALL NOT be relied upon to enforce session timeouts."

## Where Cookies Don't Follow the Same-Origin Policy

Post 1 defined an origin as scheme, host and port. Cookies were designed before that model, and [RFC 6265 §8.5](https://www.rfc-editor.org/rfc/rfc6265.html#section-8.5) lists where they differ: "Cookies do not provide isolation by port." and "Cookies do not provide isolation by scheme."

Subdomains are the other gap. [§8.6](https://www.rfc-editor.org/rfc/rfc6265.html#section-8.6): "Cookies do not provide integrity guarantees for sibling domains (and their subdomains)." Its example: foo.example.com can set a cookie with `Domain` "example.com", the browser includes it in requests to bar.example.com, and "In the worst case, bar.example.com will be unable to distinguish this cookie from a cookie it set itself."

The draft that will replace RFC 6265 adds a fix: **cookie name prefixes**. A cookie whose name starts with `__Host-` (§4.1.3.2) "will have been set with a Secure attribute, a Path attribute with a value of /, and no Domain attribute." The browser enforces it: such a cookie "would be accepted if set from a secure origin (e.g. "https://site.example/"), and rejected otherwise". The draft's summary: "This combination yields a cookie that hews as closely as a cookie can to treating the origin as a security boundary." It also names the one gap left: "Ports are the only piece of the origin model that __Host- cookies continue to ignore."

> [!IMPORTANT]
> "A cookie belongs to one origin, like everything else" is wrong. Cookies predate origins. Without the `__Host-` prefix, a cookie can be shared across ports and set by a sibling subdomain, so a weaker service on the same domain can affect a stronger one.

SP 800-63B-4 §5.1.1, published guidance, recommends the same set for session cookies. They:

- "SHALL be tagged to be accessible only on secure (i.e., HTTPS) sessions."
- "SHALL be accessible to the minimum practical hostnames and paths."
- "SHOULD be tagged as inaccessible via JavaScript (i.e., HttpOnly)."
- "SHOULD have the "__Host-" prefix and set "Path=/"."
- "SHOULD set "SameSite=Lax" or "SameSite=Strict"."

## A Session's Life: Start, Change, End

The other half of a session is the record on the server, created and ended by the server.

**Start, and every privilege change.** The OWASP cheat sheet, under [Renew the Session ID After Any Privilege Level Change](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#renew-the-session-id-after-any-privilege-level-change): "The session ID must be renewed or regenerated by the web application after any privilege level change within the associated user session." Signing in is one.

The reason is **session fixation**. RFC 6265 §8.4 says "the server SHOULD take care to avoid "session fixation" vulnerabilities", and [CWE-384](https://cwe.mitre.org/data/definitions/384.html) describes the weakness: "Authenticating a user, or otherwise establishing a new user session, without invalidating any existing session identifier gives an attacker the opportunity to steal authenticated sessions." The idea: if an identifier that existed before sign-in becomes the signed-in one, anyone who knew it beforehand now holds the signed-in session. A fresh identifier at sign-in closes that.

**Timeouts.** A session should end on its own, in two ways, both enforced by the server:

- An **idle timeout** ends a session after a period with no requests.
- An **absolute timeout** ends it a fixed time after it started. OWASP: "All sessions should implement an [absolute timeout](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#absolute-timeout), regardless of session activity."

The right lengths depend on the application and its data. What doesn't change is where they are enforced: "Session timeout management and expiration must be enforced server-side" (same cheat sheet).

**End.** Signing out has to end the session on the server. OWASP: "Enforce session expiration on the server and invalidate the session when the user logs out; deleting a cookie alone does not invalidate a stolen copy of the session ID." If only the browser forgets the cookie, a copy taken earlier still works.

**Where the token lives.** A cookie marked HttpOnly is out of reach of page scripts. Storage that scripts can read is not: SP 800-63B-4 §5.1 says session secrets "SHOULD NOT be placed in insecure locations (e.g., HTML5 Local Storage) due to the potential exposure of local storage to cross-site scripting (XSS) attacks." Post 3 covers XSS.

How testers check all of this, from sign-out to idle expiry, is in [Penetration Testing 101: Testing a Web Application](/blog/2026/12/08/pen-testing-101-testing-web-applications/).

## Try It: Read a Set-Cookie Header

You can see a session cookie's header without any real site. Save this as `server.js` in an empty folder. It is a tiny Node.js server on your own machine that answers every request with one cookie:

```text
const http = require('node:http');
const cookie = '__Host-sid=demo-not-a-real-session; '
  + 'Path=/; Secure; HttpOnly; SameSite=Lax';
http.createServer((req, res) => {
  res.setHeader('Set-Cookie', cookie);
  res.end('ok\n');
}).listen(8765, '127.0.0.1');
```

Run `node server.js`, and in a second terminal:

```bash
curl -s -i http://127.0.0.1:8765/
```

The answer begins:

```http
HTTP/1.1 200 OK
Set-Cookie: __Host-sid=demo-not-a-real-session; Path=/; Secure; HttpOnly; SameSite=Lax
```

followed by `Date`, `Connection`, `Keep-Alive` and `Content-Length` headers and the body `ok`. Stop the server with Ctrl+C. Read the cookie line against the table:

- `__Host-sid`: the prefix promises Secure, `Path=/` and no Domain, and the header keeps that promise.
- No `Domain`: the cookie goes back only to the host that set it.
- `Secure`: only over HTTPS.
- `HttpOnly`: not readable by page scripts.
- `SameSite=Lax`: held back from cross-site requests, except top-level navigations with a safe method.
- No `Expires` or `Max-Age`: a session cookie, which the server must still time out itself.

A browser would store this `__Host-` cookie only if it came from a secure origin, so this plain-HTTP demo is for reading the header, not for loading in a browser.

On a site of your own, a browser's developer tools list each stored cookie with its Domain, Path, expiry, Secure, HttpOnly and SameSite values, so you can check the same things there.

## What to Take Away

- A session cookie should hold a random, meaningless identifier; the account lives on the server.
- Whoever presents the cookie is the user, as far as the server can tell.
- Leaving out Domain is the narrower choice.
- Path is not a security boundary.
- Secure decides when the cookie is sent; HTTPS does the encrypting.
- HttpOnly hides the cookie from scripts; injected script can still act as the user.
- Set SameSite explicitly.
- Cookies ignore ports and schemes, and sibling subdomains can set them; `__Host-` narrows that to one host.
- Issue a new session identifier at sign-in and at every privilege change.
- Idle and absolute timeouts, and sign-out, are enforced on the server.

The free story [What happens when you enter a URL](https://quiz.cswithvarun.com/#/story/url-journey) includes a request carrying a Secure, HttpOnly session cookie. **Go deeper** (part of a paid plan): the [Web application security](https://quiz.cswithvarun.com/#/cyber-security/web-security) topic.

**Next in this series:** [*Web Security 101: Cross-Site Scripting and Output Encoding*](/blog/2026/12/08/web-security-101-cross-site-scripting/), on how untrusted data ends up running as code inside a page, and how encoding for the right context stops it.
