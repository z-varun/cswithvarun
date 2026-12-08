---
layout: post
title: "Web Security 101: Security Headers, CSP, HSTS and the Rest"
date: 2026-12-08 23:39:00 +0530
tags: [Web Security, Web Security 101, HTTP Headers, CSP, HSTS]
description: "What the main security response headers each tell the browser to do: Content-Security-Policy, Strict-Transport-Security, frame-ancestors and X-Frame-Options against clickjacking, X-Content-Type-Options, Referrer-Policy and Permissions-Policy, and what none of them can fix."
excerpt: "What the main security response headers each tell the browser to do: Content-Security-Policy, Strict-Transport-Security, frame-ancestors and X-Frame-Options against clickjacking, X-Content-Type-Options, Referrer-Policy and Permissions-Policy, and what none of them can fix."
series: web-security-101
---

*Previously in this series: [Web Security 101: Cross-Site Request Forgery and CORS](/blog/2026/12/08/web-security-101-csrf-and-cors/), on why another site can make the browser send a request but not read the answer, and how a site refuses the requests it didn't ask for.*

Posts 2 to 4 covered mistakes that live in a site's own code: a session cookie that travels too freely, untrusted text that lands in a page as markup, a request the server can't tell apart from a forged one. Each has a fix in the code. This last post is about a second layer: response headers that tell the browser to limit what the page may do, so that a mistake that slips through does less harm.

Each header gets its job and what it doesn't do. One real site's full configuration is in [Hardening a Static Site on Cloudflare Pages: What It Actually Took](/blog/2026/11/22/hardening-a-static-site-on-cloudflare-pages/); this post explains the headers rather than repeating it.

## Headers Are Instructions to the Browser

Every header here changes what the browser does with a response, not what the server does. The server runs the same code; the browser reads the headers and then refuses to run a script, to show the page in a frame, or to load the site over plain HTTP.

That makes them matter where a browser renders the response. The [OWASP HTTP Headers Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html#content-security-policy-csp) says of CSP: "This header is relevant to be applied in pages which can load and interpret scripts and code, but might be meaningless in the response of a REST API that returns content that is not going to be rendered." A missing CSP on a JSON API is a much smaller gap than on an HTML page that shows account data.

> [!WARNING]
> Headers limit the damage of mistakes in the page. They don't remove the mistakes: an XSS flaw, a missing CSRF check or a weak session still has to be fixed in the code.

## Content-Security-Policy

**Content Security Policy (CSP)** is, in the words of [CSP Level 3](https://www.w3.org/TR/CSP3/#intro), "a tool which developers can use to lock down their applications in various ways, mitigating the risk of content injection vulnerabilities such as cross-site scripting, and reducing the privilege with which their applications execute." It lets a site "control the resources which a particular page can fetch or execute" ([abstract](https://www.w3.org/TR/CSP3/#abstract)).

A policy is a list of **directives**, separated by semicolons, each naming what is allowed for one kind of resource:

```http
Content-Security-Policy: default-src 'self'; object-src 'none';
  base-uri 'self'
```

(Shown on two lines to fit; a real header is one line.) `default-src` "serves as a fallback for the other fetch directives" ([§6.1.3](https://www.w3.org/TR/CSP3/#directive-default-src)), so `'self'` here means: load scripts, styles, images and the rest only from the page's own origin, unless a more specific directive says otherwise. [`script-src`](https://www.w3.org/TR/CSP3/#directive-script-src) "restricts the locations from which scripts may be executed", including "inline script blocks". `object-src 'none'` allows no plugin content at all, and [`base-uri`](https://www.w3.org/TR/CSP3/#directive-base-uri) limits what a `<base>` element may point to.

`'unsafe-inline'` in `script-src` badly weakens a policy: it lets script written into the page run, which is where injected script ends up.

A page that needs some inline script can allow it with a **nonce**, a random value in the header that each allowed `<script>` must repeat. CSP3 ([§7.1, "Nonce Reuse"](https://www.w3.org/TR/CSP3/#security-nonces)) is strict about it: "the server MUST generate a unique value each time it transmits a policy." A static site serves the same bytes to everyone, so it can't do that; it can allow an inline script by its hash (a `sha256-` source) or move every script into files, which is what the hardening post did.

CSP3 is clear about its place: "CSP is not intended as a first line of defense against content injection vulnerabilities. Instead, CSP is best used as defense-in-depth." A strict CSP can stop injected script from running or loading; the XSS flaw itself is still there.

**Rolling one out.** The `Content-Security-Policy-Report-Only` header ([§3.2](https://www.w3.org/TR/CSP3/#cspro-header)) "allows web developers to experiment with policies by monitoring (but not enforcing) their effects". The browser reports what the policy would have blocked and blocks nothing; once the reports are clean, the site enforces it. Reports keep their value after that: a report of blocked inline script on a page that has none can be the first sign of an injection.

**Header, not `<meta>`.** A policy can also be set in a `<meta>` element, with limits. [§3.3](https://www.w3.org/TR/CSP3/#meta-element) notes that the report-only header "is not supported inside a meta element. Neither are the report-uri, frame-ancestors, and sandbox directives." Framing protection, below, needs a real header.

## Strict-Transport-Security

[RFC 6797](https://www.rfc-editor.org/rfc/rfc6797.html) defines **HTTP Strict Transport Security (HSTS)**: "a mechanism enabling web sites to declare themselves accessible only via secure connections". Once a browser has seen the header from a host, it stops using plain HTTP there: for an `http` URL to that host, "The UA MUST replace the URI scheme with "https"" ([§8.3](https://www.rfc-editor.org/rfc/rfc6797.html#section-8.3)).

- **`max-age`** says for how many seconds the browser keeps the rule ([§6.1.1](https://www.rfc-editor.org/rfc/rfc6797.html#section-6.1.1)), counted from when it receives the header. `max-age=0` tells the browser to forget the host. How long to choose is each site's decision.
- **`includeSubDomains`** extends the rule to "any subdomains of the host's domain name" ([§6.1.2](https://www.rfc-editor.org/rfc/rfc6797.html#section-6.1.2)). Every subdomain then has to work over HTTPS.
- **No click-through.** For a known HSTS host, the browser "MUST terminate the connection" on any error in the secure connection, certificate errors included ([§8.4](https://www.rfc-editor.org/rfc/rfc6797.html#section-8.4)), and the RFC advises browsers to do so with "no user recourse" ([§12.1](https://www.rfc-editor.org/rfc/rfc6797.html#section-12.1)): no button to continue anyway.

**It only counts over HTTPS.** "If an HTTP response is received over insecure transport, the UA MUST ignore any present STS header field(s)." ([§8.1](https://www.rfc-editor.org/rfc/rfc6797.html#section-8.1)), and a server "MUST NOT include the STS header field in HTTP responses conveyed over non-secure transport" ([§7.2](https://www.rfc-editor.org/rfc/rfc6797.html#section-7.2)). So the plain-HTTP redirect can't turn HSTS on; the HTTPS response it leads to must carry the header.

**The first visit is still exposed.** [§14.6](https://www.rfc-editor.org/rfc/rfc6797.html#section-14.6) names it the "Bootstrap MITM Vulnerability": a first request over `http`, typed or followed from a link, "is vulnerable to various attacks", because the browser hasn't seen the header yet. Browsers' built-in **preload lists** help close that gap for the sites on them. The `preload` token sites send for this isn't defined in RFC 6797; it belongs to the preload list. The [OWASP HSTS Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Strict_Transport_Security_Cheat_Sheet.html) warns that sending it "can have **PERMANENT CONSEQUENCES**" for a site that later needs plain HTTP on any subdomain. The hardening post explains why that site left it out.

HSTS protects the connection, not the visitor's judgment: RFC 6797 says plainly that it "is not a defense against phishing per se" ([§2.3.2.1](https://www.rfc-editor.org/rfc/rfc6797.html#section-2.3.2.1)). What HTTPS itself protects is in [Networking 101: HTTP and HTTPS, What a Request Carries](/blog/2026/12/08/networking-101-http-and-https/).

## Framing: frame-ancestors and X-Frame-Options

**Clickjacking**, also called UI redress, loads a real page inside a frame on another site, hidden or disguised, so that a visitor's click lands on the real page. If the visitor is signed in, the click acts with their session. CWE-1021, [Improper Restriction of Rendered UI Layers or Frames](https://cwe.mitre.org/data/definitions/1021.html), describes the weakness behind it: "The web application does not restrict or incorrectly restricts frame objects or UI layers that belong to another application or domain."

The fix is for the page to say who may frame it. CSP3 [§6.4.2](https://www.w3.org/TR/CSP3/#directive-frame-ancestors): "The frame-ancestors directive restricts the URLs which can embed the resource using frame, iframe, object, or embed." `frame-ancestors 'none'` allows no one; `frame-ancestors 'self'` allows only pages of the same origin.

The older header, `X-Frame-Options`, does the same job with `DENY` or `SAMEORIGIN`. It is described in [RFC 7034](https://www.rfc-editor.org/rfc/rfc7034.html), an Informational RFC. CSP3 relates the two ([§6.4.2.2](https://www.w3.org/TR/CSP3/#frame-ancestors-and-frame-options)): "The 'none' source expression is roughly equivalent to that header's `DENY`, and 'self' to that header's `SAMEORIGIN`." When a page has an enforced `frame-ancestors`, the `X-Frame-Options` header "will be ignored", so sending both does no harm. The [OWASP HTTP Headers Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html#x-frame-options) recommends: "Use Content Security Policy (CSP) frame-ancestors directive if possible."

> [!NOTE]
> `frame-ancestors` in a `<meta>` tag does nothing (CSP3 §3.3, above). A page that sets it only in its HTML can still be framed.

Post 2's cookie attributes help too: the [OWASP Clickjacking Defense Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Clickjacking_Defense_Cheat_Sheet.html) lists "Preventing session cookies from being included in cross-site iframe requests" among its three main mechanisms. A framed page that gets no session cookie has no signed-in account to act with.

## The Short Ones: nosniff, Referrer-Policy, Permissions-Policy

**`X-Content-Type-Options: nosniff`.** The [Fetch Standard §3.6](https://fetch.spec.whatwg.org/#x-content-type-options-header) says this header "can be used to require checking of a response’s `Content-Type` header against the destination of a request." `nosniff` is its only value. In plain terms: a file the server labels as plain text or an image isn't run as a script just because a page asks for it as one. This matters on sites that serve files their users uploaded.

**`Referrer-Policy`.** When a page links to or loads something from another site, the browser may tell that site where the visitor came from in the `Referer` header. The [W3C Referrer Policy](https://www.w3.org/TR/referrer-policy/#abstract) document describes "how an author can set a referrer policy for documents they create, and the impact of such a policy on the Referer HTTP header for outgoing requests and navigations." The risk is a full URL leaking: a password-reset page whose address carries a token, with a link to an outside help site, could hand that token over. With `strict-origin-when-cross-origin`, a page at `https://example.com/page.html` sends its full URL to its own origin but only `https://example.com/` to other sites ([§3.7](https://www.w3.org/TR/referrer-policy/#referrer-policy-strict-origin-when-cross-origin)), and nothing at all to plain-HTTP addresses. The OWASP cheat sheet: "Set the header explicitly rather than relying on browser defaults." The better fix is still to keep secrets out of URLs.

**`Permissions-Policy`.** It switches off browser features a site doesn't use. The [OWASP cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html#permissions-policy-formerly-feature-policy): "This means that you can configure your site to never allow the camera or microphone to be activated. This prevents that an injection, for example an XSS, enables the camera, the microphone, or other browser feature."

Two more are named here only. `Cross-Origin-Resource-Policy` ([Fetch §3.7](https://fetch.spec.whatwg.org/#cross-origin-resource-policy-header)) lets a response say which origins may load it without CORS, and `Cross-Origin-Opener-Policy` ([HTML Standard §7.1.3](https://html.spec.whatwg.org/multipage/browsers.html#cross-origin-opener-policies)) lets a page be placed in a new top-level browsing context, apart from the page that opened it. The hardening post shows both in use.

And some not to rely on:

- **`X-XSS-Protection`.** OWASP: "Do not set this header or explicitly turn it off." Its job belongs to a CSP that disables inline script.
- **`Server` and `X-Powered-By`.** OWASP calls `Server` "not a security header" and says `X-Powered-By` "exposes the server to attackers". It recommends removing `X-Powered-By`, and removing `Server` or giving it a non-informative value. A tester reads them, as [Penetration Testing 101: Testing a Web Application](/blog/2026/12/08/pen-testing-101-testing-web-applications/) shows.

## Try It: Read a Site's Headers

`curl -sI` asks for the headers only. These examples use this blog, the quiz site and example.com; header values change as sites change, so expect yours to differ. Check only sites you run or are allowed to test.

```bash
curl -sI https://www.cswithvarun.com/ \
  | grep -i -E '^(strict|x-frame|x-content|referrer)' \
  | sed -E 's/max-age=[0-9]+/max-age=<seconds>/'
```

```text
strict-transport-security: max-age=<seconds>; includeSubDomains
referrer-policy: strict-origin-when-cross-origin
x-content-type-options: nosniff
x-frame-options: SAMEORIGIN
```

The same command against the quiz site printed the same values, in another order, except `x-frame-options: DENY`. The `sed` step hides the `max-age` number: how long to choose is each site's own decision, not a value to copy. Against `https://example.com/` it printed nothing: none of these headers was sent. Headers are each site's choice.

The two sites' CSPs are long and change with the sites, so pull out only three directives:

```bash
curl -sI https://quiz.cswithvarun.com/ \
  | grep -i '^content-security-policy' \
  | tr ';' '\n' \
  | grep -E 'default-src|object-src|frame-ancestors'
```

```text
content-security-policy: default-src 'self'
 object-src 'none'
 frame-ancestors 'none'
```

For this blog the last line was `frame-ancestors 'self'`. Each site's framing rule matches its `X-Frame-Options` (`'none'` with `DENY`, `'self'` with `SAMEORIGIN`), and each policy names the few outside origins it needs: the quiz site its sign-in provider, this blog its analytics and its contact form's service. A policy fits what a site does; there is no single template.

Last, the plain-HTTP address:

```bash
curl -sI http://www.cswithvarun.com/
```

It answered `HTTP/1.1 301 Moved Permanently` with a `Location:` pointing to the `https://` address, and no `strict-transport-security` line. That is RFC 6797's rule at work: HSTS arrives on the HTTPS response, never on the plain-HTTP one.

## What to Take Away

- Security headers tell the browser to limit a page. They reduce the harm of a mistake; they don't fix it.
- CSP lists where each kind of resource may come from. `'unsafe-inline'` in `script-src` undoes most of its value against XSS. Roll a policy out in report-only mode first.
- HSTS makes a browser use only HTTPS for a host, and only counts when it arrives over HTTPS. The first visit stays exposed unless the site is preloaded.
- `frame-ancestors` (or `X-Frame-Options`) stops other sites from framing a page. It doesn't work in a `<meta>` tag.
- `nosniff`, `Referrer-Policy` and `Permissions-Policy` each close one smaller gap. `X-XSS-Protection` is one to leave off.

The free quiz [Hardening a static site](https://quiz.cswithvarun.com/#/blog/hardening-static-site) covers CSP and HSTS on one real site.

**Go deeper** (part of a paid plan): the story [How HTTPS keeps you safe](https://quiz.cswithvarun.com/#/story/https-safety) has a step on HSTS; the [Web application security](https://quiz.cswithvarun.com/#/cyber-security/web-security) and [PKI, TLS and certificates](https://quiz.cswithvarun.com/#/cyber-security/pki-tls) topics have more questions on these headers and on HTTPS.

**Next:** this is the last post in Web Security 101. The series box above lists all five posts, to go back over any of them.
