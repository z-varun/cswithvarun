---
layout: post
title: "Web Security 101: Cross-Site Request Forgery and CORS"
date: 2026-12-08 23:29:00 +0530
tags: [Web Security, Web Security 101, CSRF, CORS, Browsers]
description: "Why a browser will send a request to your site, cookies included, when another site asks it to; how CSRF tokens, SameSite cookies, Origin checks and Fetch Metadata stop forged requests; and what CORS actually does: lets another origin read a response, never stops one being sent."
excerpt: "Why a browser will send a request to your site, cookies included, when another site asks it to; how CSRF tokens, SameSite cookies, Origin checks and Fetch Metadata stop forged requests; and what CORS actually does: lets another origin read a response, never stops one being sent."
series: web-security-101
---

*Previously in this series: [Web Security 101: Cross-Site Scripting and Output Encoding](/blog/2026/12/08/web-security-101-cross-site-scripting/), on how untrusted data ends up running as code inside a page, and how encoding for the place it lands stops it.*

Post 1 drew a line between two things a page can do with another origin: send to it, and read from it. The same-origin policy blocks the reading. It mostly leaves the sending alone. Post 2 showed that cookies are attached by where a request goes, not by which page asked for it.

Put those two facts together and you get **cross-site request forgery** (CSRF): a page on one site makes your browser send a request to another site where you are signed in, and your session cookie goes along with it. This post covers why that works, the defenses that stop it, and **CORS**, which is often mistaken for one of those defenses. It isn't: CORS decides who may *read* a response, not who may send a request.

## Sending Is Allowed, and Cookies Go Along

[RFC 6454 §3.4.2](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.4.2), the origin RFC, says it plainly: "Sending information to another origin is permitted." Links, form posts and images all send requests across origins, and the web depends on that. The next section of the RFC, §3.4.3, names the cost: "the ability to send network requests to another origin gives rise to cross-site request forgery vulnerabilities".

Cookies make it worse. [RFC 6265 §8.2](https://www.rfc-editor.org/rfc/rfc6265.html#section-8.2), titled "Ambient Authority", explains: "When issuing those requests, user agents attach cookies even if the remote party does not know the contents of the cookies, potentially letting the remote party exercise authority at an unwary server."

[CWE-352](https://cwe.mitre.org/data/definitions/352.html), Cross-Site Request Forgery, describes the weakness from the server's side: "The web application does not, or cannot, sufficiently verify whether a request was intentionally provided by the user who sent the request, which could have originated from an unauthorized actor." The [OWASP Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) puts the consequence this way: "If a target user is authenticated to the site, unprotected target sites cannot distinguish between legitimate authorized requests and forged authenticated requests."

The shape, in words: you are signed in to a site that has a form for changing your account settings. You visit a page on another site. That page contains a form aimed at the first site's settings endpoint, and it submits the form in your browser. Your browser sends the request with your session cookie, and the server, seeing a valid session, makes the change. The other site never sees the response, and doesn't need to: the change has already happened.

> [!WARNING]
> "CSRF steals the cookie" is wrong. In CSRF the attacker never sees the cookie. The browser sends it on the attacker's behalf, and the forged request does whatever the user could do.

## Defenses That Work: Methods and Tokens

**Don't change state with GET.** The OWASP cheat sheet: "Do not use GET requests for state changing operations." [RFC 9110 §9.2.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.1) calls a method safe when its semantics are "essentially read-only". This matters for the defenses below too: a `SameSite=Lax` cookie still goes along on a cross-site link that is followed with GET.

Using POST isn't a defense on its own, though. A page on another site can submit a POST form to yours. Using POST keeps state changes off links and navigations, but you still need a token or an origin check.

**A token the attacker can't know.** OWASP's first advice is to use the CSRF protection built into your framework. If there is none: "add CSRF tokens to all state-changing requests (requests that cause actions on the site) and validate them on the backend." In the **synchronizer token pattern**, the server puts a random value tied to the session into each form (as a hidden field) and checks it when the form comes back. The forging page can make the browser send the cookie, but it can't read the page that holds the token, so it can't include it. OWASP says such tokens should be unique per user session, secret and unpredictable. Stateless variants, the signed **double-submit cookie** and **custom request headers** for APIs, are described in the same cheat sheet.

NIST's guidance on sessions requires the same idea. [NIST SP 800-63B-4 §5.1](https://pages.nist.gov/800-63-4/sp800-63b.html#bindings): "POST/PUT content SHALL contain a session identifier that the RP SHALL verify to protect against cross-site request forgery (CSRF)."

## Checking Where a Request Came From

**The `Origin` header.** The [Fetch Standard §3.2](https://fetch.spec.whatwg.org/#origin-header): "The `Origin` request header indicates where a fetch originates from." And it isn't limited to cross-origin reads: it "is also included for all requests whose method is neither `GET` nor `HEAD`" ([§3.3.2](https://fetch.spec.whatwg.org/#http-requests)). So a state-changing request from a browser names the origin of the page that sent it, and the server can refuse one that isn't its own. OWASP's rule: "If the Origin header is present, verify that its value matches the target origin."

**Fetch Metadata.** The [W3C Fetch Metadata Request Headers](https://www.w3.org/TR/fetch-metadata/) specification defines headers "that aim to provide servers with enough information to make a priori decisions about whether or not to service a request based on the way it was made". The main one for CSRF is `Sec-Fetch-Site`, whose values are "cross-site", "same-origin", "same-site" and "none" (§2.3). OWASP's policy: "By default, reject non-safe methods (POST / PUT / PATCH / DELETE) when `Sec-Fetch-Site: cross-site`." It also calls a fallback to the standard origin headers "a mandatory requirement", for browsers that don't send Fetch Metadata.

Why trust these headers? A page's script can't set them. The Fetch Standard lists `Origin` among the forbidden request headers, together with any name starting with `Sec-`, and explains: "These are forbidden so the user agent remains in full control over them."

**SameSite, as a layer.** Post 2 introduced the `SameSite` cookie attribute, defined in [the draft that will replace RFC 6265](https://datatracker.ietf.org/doc/draft-ietf-httpbis-rfc6265bis/) and recommended by NIST SP 800-63B-4 §5.1.1. It keeps the session cookie off many cross-site requests. The draft itself (§5.6.7.1) says `Lax` "provides reasonable defense in depth against CSRF attacks that rely on unsafe HTTP methods (like POST), but does not offer a robust defense against CSRF as a general category of attack". And §8.8.1: "It is, however, prudent to ensure that this designation is not the extent of a site's defense against CSRF". OWASP agrees: `SameSite` "is useful as a defense-in-depth control but it does not replace a proper CSRF defense in most deployments."

So "SameSite=Lax solved CSRF" is too strong. SameSite removes the cookie from many cross-site requests, but requests from the same site (a sibling subdomain is the same site, as post 1 showed), GET endpoints that change state, and browsers that don't apply the attribute remain. Use it alongside a token or an `Origin` check.

**XSS beats all of these.** OWASP: "Remember that Cross-Site Scripting (XSS) can defeat all CSRF mitigation techniques!" A script injected into your own origin (post 3) sends same-origin requests: `Origin` and `Sec-Fetch-Site` say they come from you, `SameSite` lets the cookie through, and the script can read the page that holds the token.

## CORS: Who May Read the Answer

CSRF is about sending. **Cross-Origin Resource Sharing** (CORS) is about reading. The [Fetch Standard §3.3](https://fetch.spec.whatwg.org/#http-cors-protocol) explains why it exists: "To allow sharing responses cross-origin and allow for more versatile fetches than possible with HTML's form element, the CORS protocol exists. It is layered on top of HTTP and allows responses to declare they can be shared with other origins."

It is opt-in on purpose. The same section: "It needs to be an opt-in mechanism to prevent leaking data from responses behind a firewall (intranets). Additionally, for requests including credentials it needs to be opt-in to prevent leaking potentially-sensitive data."

The opt-in is a response header. `Access-Control-Allow-Origin` "Indicates whether the response can be shared, via returning the literal value of the `Origin` request header (which can be `null`) or `*` in a response" (§3.3.3). For requests that carry cookies, the wildcard isn't enough: "If credentials mode is "include", then `Access-Control-Allow-Origin` cannot be `*`." ([§3.3.5](https://fetch.spec.whatwg.org/#cors-protocol-and-credentials)). The common mistake is to copy whatever `Origin` a request carries into that header and allow credentials too, which lets every site read signed-in users' responses. The rule: compare the request's `Origin` against an allowlist of exact origins you trust.

When is `*` fine? The Fetch Standard's [basic safe CORS protocol setup](https://fetch.spec.whatwg.org/#basic-safe-cors-protocol-setup) answers: "if a resource cannot be accessed from a random device connected to the web using curl and wget the aforementioned header is not to be included. If it can be accessed however, it is perfectly fine to do so." Public, cookie-free data gains nothing from being hidden from other pages. And "Even if a resource exposes additional information based on cookie or HTTP authentication, using the above header will not reveal it."

**Preflight.** For anything beyond what a form can do, the browser asks first: "For requests that are more involved than what is possible with HTML's form element, a CORS-preflight request is performed, to ensure request's current URL supports the CORS protocol." The preflight "uses `OPTIONS` as method" (§3.3.2). The line falls at the form element because forms could always send GET and POST across origins, with a few body types. Most of what a form can't do, such as `PUT`, `DELETE` or a JSON body, needs the server's permission first.

> [!IMPORTANT]
> "CORS protects my API from other sites" is wrong. CORS loosens the same-origin policy; it never tightens it. It decides whether a page on another origin may read your response. Simple requests, such as form posts, are sent whatever your CORS settings say, so CSRF defenses are still needed.

A CORS error in the browser console doesn't mean the request never reached the server. For a simple request, the server usually received and processed it; the browser only refused to hand the response to the page.

## CSRF and CORS Side by Side

| Question | CSRF | CORS |
| --- | --- | --- |
| What it concerns | A request sent in the user's name | A response read by another origin |
| What goes wrong | The server acts on a forged request | The server shares data too widely |
| Who decides | The server, checking token and origin | The browser, from the server's headers |
| Where the fix goes | Checks on every state-changing request | Exact origins in `Access-Control-Allow-Origin` |

## Try It: A Request Is Sent Whatever Its Origin

`curl` can put any `Origin` header on a request. Send one to example.com, claiming to come from `other.example`, and show the request headers curl sent and the status line of the answer:

```bash
curl -sv -o /dev/null \
  -H 'Origin: https://other.example' \
  https://example.com/ 2>&1 | grep -E '^(> |< HTTP)'
```

```text
> GET / HTTP/2
> Host: example.com
> User-Agent: curl/8.7.1
> Accept: */*
> Origin: https://other.example
> 
< HTTP/2 200 
```

Your `User-Agent` line shows your own curl's version, and the HTTP version can differ with your curl. Two things to notice. First, the `Origin` header says whatever the client wrote. That is fine for the defenses above: they protect against a *browser* being tricked, and a browser sets `Origin` itself. A request from curl carries no victim's cookie, so a false `Origin` gains it nothing. Second, there is no `Sec-Fetch-Site` line: curl doesn't send Fetch Metadata. Browsers add it themselves, which is why a script on another site can't fake it.

Now the same kind of request to a JSON endpoint on the quiz site, keeping only the status and content type of the answer:

```bash
curl -s -D - -o /dev/null \
  -H 'Origin: https://other.example' \
  https://quiz.cswithvarun.com/api/me \
  | grep -i -E '^(HTTP|content-type)'
```

```text
HTTP/2 200 
content-type: application/json; charset=utf-8
```

The server built and sent its answer to a request naming another origin. Whether a script on `other.example` could read it is decided afterwards, by the browser, from the CORS headers in the response. (Header values on a live site can change, so your output may differ.) To see the browser side, open a request in your browser's developer tools and find `Origin` and `Sec-Fetch-Site` among its request headers.

## What to Take Away

- Browsers send cross-origin requests, and attach cookies by destination.
- CSRF: the attacker never sees the cookie or the response.
- Don't change state with GET; POST alone isn't a defense.
- Use the framework's CSRF protection, or a per-session token.
- Check `Origin` or `Sec-Fetch-Site` on state-changing requests.
- SameSite is a layer, not the whole defense.
- XSS defeats every CSRF defense.
- CORS controls reading, never sending.
- With credentials, allow exact origins, never `*` or an echo.
- A CORS error doesn't mean the server did nothing.

**Go deeper** (part of a paid plan): the [Web application security](https://quiz.cswithvarun.com/#/cyber-security/web-security) topic has practice questions on CSRF, SameSite and CORS, and the [Identity and access management](https://quiz.cswithvarun.com/#/cyber-security/identity-access) topic covers login CSRF and the OAuth `state` parameter. For which methods HTTP calls safe, see [Networking 101: HTTP and HTTPS, What a Request Carries](/blog/2026/12/08/networking-101-http-and-https/).

**Next in this series:** [*Web Security 101: Security Headers, CSP, HSTS and the Rest*](/blog/2026/12/08/web-security-101-security-headers/), on the response headers that tell the browser to limit what a page can load, frame and send, and what none of them can fix.
