---
layout: post
title: "Web Security 101: Origins and the Same-Origin Policy"
date: 2026-12-08 22:59:00 +0530
tags: [Web Security, Web Security 101, Security, Browsers, Fundamentals]
description: "What a browser means by an origin (scheme, host and port), why two pages from different origins can't read each other's data, what the same-origin policy still lets through (links, images, scripts and form posts), and how a site differs from an origin."
excerpt: "What a browser means by an origin (scheme, host and port), why two pages from different origins can't read each other's data, what the same-origin policy still lets through (links, images, scripts and form posts), and how a site differs from an origin."
series: web-security-101
---

*This is the first post in Web Security 101, a five-part series for students and developers who are new to web security. It starts with origins and the same-origin policy; later posts cover cookies and sessions, cross-site scripting, cross-site request forgery and CORS, and security headers.*

A browser is an unusual program. In one window it can hold a bank account, a webmail inbox and a page from a site nobody has heard of, and it runs code from all of them at once. Each of those pages is allowed to run scripts. Something has to stop the unknown page's script from reading the inbox.

That something is the **origin**, and the rule built on it, the **same-origin policy**. This post defines an origin, sets out what the policy blocks and what it deliberately allows, explains why a script inside a page is trusted as fully as the page itself, and separates the origin from a looser idea the browser also uses: the site. The rest of the series builds on all four.

## Many Sites, One Browser

The HTML Standard, which defines how browsers load and run pages, opens its section on [origins](https://html.spec.whatwg.org/multipage/browsers.html#origin) with the model in three sentences:

> "Origins are the fundamental currency of the web's security model. Two actors in the web platform that share an origin are assumed to trust each other and to have the same authority. Actors with differing origins are considered potentially hostile versus each other, and are isolated from each other to varying degrees."

Its own example: if a page on Example Bank's site, `bank.example.com`, "tries to examine the DOM of Example Charity's web site, hosted at charity.example.org, a "SecurityError" DOMException will be raised." The DOM is the page's content as scripts see it. One origin's script can't look inside another origin's page.

## An Origin Is Scheme, Host and Port

The origin is defined in [RFC 6454 §3.2](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.2), "The Web Origin Concept": "Roughly speaking, two URIs are part of the same origin (i.e., represent the same principal) if they have the same scheme, host, and port."

```text
  https://www.example.com:443/account?tab=orders
  \___/   \_____________/ \_/\_________________/
  scheme       host      port  path and query
  \_________________________/
           origin
```

Everything after the port is ignored. The RFC's examples ([§3.2.1](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.2.1)) put `http://example.com/`, `http://example.com:80/` and `http://example.com/path/file` in one origin: the path doesn't count, and writing out the default port (80 for `http`, 443 for `https`) changes nothing. In the same section, `http://example.com:8080/`, `http://www.example.com/`, `https://example.com/` and `http://example.org/` are each a different origin.

Two consequences catch people out:

- **Same domain is not same origin.** `https://example.com`, `http://example.com` and `https://example.com:8443` are three different origins. Scheme, host and port must all match.
- **Subdomains don't share an origin.** `www.example.com` and `api.example.com` are different origins, and the browser isolates them from each other, even though one company runs both.

**Why the scheme counts.** The RFC answers this directly. Without the scheme, "there would be no isolation between http://example.com and https://example.com because the two have the same host", and "an active network attacker could corrupt content retrieved from http://example.com and have that content instruct the user agent to compromise the confidentiality and integrity of content retrieved from https://example.com, bypassing the protections afforded by TLS". [*Cryptography 101: Putting It Together, Certificates and How TLS Uses Them*](/blog/2026/12/08/cryptography-101-certificates-and-tls/) covers what TLS protects; the separate origin keeps an unprotected page from reaching into a protected one.

The HTML Standard has one more kind: an **opaque origin**, an internal value that is serialized as `null` and for which "the only meaningful operation is testing for equality". A frame sandboxed without the `allow-same-origin` keyword, for example, is forced into an opaque origin, so it can't reach content from the origin it was loaded from.

## What the Policy Blocks, and What It Allows

The policy is narrower than it sounds. [RFC 6454 §3.4.2](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.4.2) states what it protects:

> "Generally, reading information from another origin is forbidden. However, an origin is permitted to use some kinds of resources retrieved from other origins. For example, an origin is permitted to execute script, render images, and apply style sheets from any origin."

The same section allows a page to "display content from another origin, such as an HTML document in an HTML frame", and adds: "Sending information to another origin is permitted."

| A page on one origin can | Across origins? |
| --- | --- |
| Link to another origin's page | Yes |
| Show another origin's image, style sheet or frame | Yes |
| Run a script loaded from another origin | Yes |
| Submit a form to another origin | Yes, the request is sent |
| Read another origin's response or page content | No, unless that origin allows it |

So the same-origin policy mostly limits what a page can read, not what it can send. A page can load images, scripts and styles from anywhere and can submit a form to any site; it can't read another origin's responses or pages unless that origin allows it.

Sending is not unlimited. The same section says browsers "restrict documents to sending information using particular protocols, such as in an HTTP request without custom headers." And even the allowed uses leak a little: [§3.4.3](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.4.3) notes that "the ability to display images from another origin leaks their height and width", and that "the ability to send network requests to another origin gives rise to cross-site request forgery vulnerabilities". Post 4 starts from that sentence: when a page sends a form to another site, the browser may attach that site's cookies.

For scripts reaching into other pages, [§3.4.1](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.4.1) gives the rule: content from one URI can access objects from another "if, and only if, the two URIs belong to the same origin". The exceptions are deliberate. HTML's `postMessage` "is visible across origins explicitly to facilitate cross-origin communication": two origins that want to talk can pass messages, without either reaching into the other.

A server can also choose to let other origins read its responses. Network resources "can also opt into letting other origins read their information, for example, using Cross-Origin Resource Sharing [CORS]" (§3.4.2). CORS is a way for a server to relax the policy for its own responses. Post 4 explains how it works.

> [!NOTE]
> The policy protects responses, not servers. A request a page isn't allowed to read may still reach the server and still change something there. A server can't rely on the browser to stop cross-origin requests.

## A Script Runs With the Page's Authority

The policy decides trust by URL, and a page decides which URLs to trust. [RFC 6454 §3.1](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.1) uses `<script src="https://example.com/library.js">` as its example: the browser will "execute the script with the privileges of the document. In this way, the document grants all the privileges it has to the resource designated by the URI. In essence, the document declares that it trusts the integrity of information retrieved from that URI."

The script's own address doesn't matter once it runs. [§3.3](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.3) says an HTML document "carries the full authority of its origin, and scripts within (or imported into) the document can access every resource in its origin." A `<script src>` from another server runs with your page's full authority. Include only scripts you trust as much as your own code.

The same holds for script that was never meant to be there. [RFC 6454 §8.3](https://www.rfc-editor.org/rfc/rfc6454.html#section-8.3) uses cross-site scripting as its example of ambient authority: "If an attacker can inject script content into an HTML document, those scripts will run with the authority of the document's origin, perhaps allowing the script access to sensitive information". The same-origin policy can't help, because the injected script is *inside* the origin. Post 3 covers how that happens and how output encoding prevents it.

The authority belongs to the whole origin, not to one page or folder. The RFC is blunt that "user agents do not isolate resources within an origin" (§3.4.3). Two applications at `https://example.com/team-a/` and `https://example.com/team-b/` share one origin, and the browser does nothing to keep them apart. [§3.2](https://www.rfc-editor.org/rfc/rfc6454.html#section-3.2) gives a university example, where students host pages at `https://example.edu/~student/`: "every student's web site inhabits the same origin, which might not be desirable." Content that must be kept apart needs its own origin, usually its own host, not just its own path.

> [!WARNING]
> Every script in a page, whether first-party, from a vendor or injected, holds the page origin's full authority. There is no smaller boundary inside an origin.

## Site Is Not Origin

Browsers also use a looser grouping, the **site**. The HTML Standard's [section on sites](https://html.spec.whatwg.org/multipage/browsers.html#sites) defines it: "A site is an opaque origin or a scheme-and-host." To get the site of an origin, the browser keeps the scheme and replaces the host with its **registrable domain**, which the [URL Standard](https://url.spec.whatwg.org/#host-registrable-domain) describes as "a domain formed by host’s public suffix and the domain label preceding it": for `www.example.com`, the public suffix is `com` and the registrable domain is `example.com`. The port plays no part.

So `https://www.example.com` and `https://api.example.com` are cross-origin but **same-site**: both reduce to `https` and `example.com`. The standard's own table lists `https://example.com` and `https://sub.example.com` as same site, and `https://example.com` and `http://non-secure.example.com` as not, because the schemes differ.

Same origin means scheme, host and port all match. Same site is looser: any two hosts under one registrable domain, over the same scheme. The two terms are not synonyms, and the standard itself prefers the stricter one: "the same site and schemelessly same site concepts should be avoided when possible, in favor of same origin checks."

Some older mechanisms don't follow origins at all. [RFC 6454 §8.2](https://www.rfc-editor.org/rfc/rfc6454.html#section-8.2) warns that "many technologies in use today, such as cookies [RFC6265], pre-date the modern web origin concept. These technologies often have different isolation units, leading to vulnerabilities." Cookies are one of them, and the subject of the next post, which also covers the cookie attribute `SameSite`. The `Sec-Fetch-Site` request header in post 4 tells a server whether a request is same-origin, same-site or cross-site.

## Try It: Work Out the Origin

Node.js's built-in `URL` class computes the origin of a URL, so you can check the rules without a browser. This prints six URLs and their origins:

```bash
node -e 'for (const u of [
  "https://example.com/cart",
  "https://example.com:443/account?x=1",
  "http://example.com/cart",
  "https://example.com:8443/",
  "https://www.example.com/",
  "https://api.example.com/v1",
]) console.log(u.padEnd(36), new URL(u).origin)'
```

```text
https://example.com/cart             https://example.com
https://example.com:443/account?x=1  https://example.com
http://example.com/cart              http://example.com
https://example.com:8443/            https://example.com:8443
https://www.example.com/             https://www.example.com
https://api.example.com/v1           https://api.example.com
```

The first two are one origin: the path and query drop out, and so does the default port 443. The third differs by scheme, the fourth by port, and the last two by host. Those last two are still the same site, since both sit under `example.com`.

In a browser, typing `location.origin` in the developer console shows the origin of the page you are on.

## What to Take Away

- An origin is scheme, host and port. Path and query don't count; a written-out default port changes nothing.
- `http` and `https` versions of a host, its other ports and its subdomains are all different origins.
- The same-origin policy mainly stops reading across origins. Loading images, scripts and styles, framing pages, linking and sending form posts are allowed.
- A server can let other origins read its responses (CORS); that relaxes the policy for its own responses.
- Any script in a page, from any source, runs with the page origin's full authority, and nothing separates paths within one origin.
- Same site (scheme plus registrable domain) is looser than same origin. Cookies predate both and follow their own rules.

To follow a whole request from the address bar to the page, try the free story [What happens when you enter a URL](https://quiz.cswithvarun.com/#/story/url-journey) on the quiz site. **Go deeper** (part of a paid plan): the topic [Web application security](https://quiz.cswithvarun.com/#/cyber-security/web-security).

**Next in this series:** [*Web Security 101: Cookies and Sessions*](/blog/2026/12/08/web-security-101-cookies-and-sessions/), on how a session cookie keeps you signed in, why cookies follow different rules from origins, and the attributes that limit where a cookie travels.
