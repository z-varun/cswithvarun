---
layout: post
title: "Networking 101: HTTP and HTTPS, What a Request Carries"
date: 2026-12-08 09:40:00 +0530
tags: [Networking, Networking 101, HTTP, HTTPS, TLS]
description: "What travels in a web request and its response: the parts of a URL, the request line and headers, methods and status codes, cookies, and what HTTPS protects and what it still reveals."
excerpt: "What travels in a web request and its response: the parts of a URL, the request line and headers, methods and status codes, cookies, and what HTTPS protects and what it still reveals."
series: networking-101
---

*Previously in this series: [Networking 101: TCP, UDP and Ports](/blog/2026/12/08/networking-101-tcp-udp-ports/), on how port numbers and TCP get data reliably to the right program.*

The last four posts built the road: layers and addresses, subnets and NAT, DNS, and a TCP connection to port 443. This final post is about what travels on it when a browser loads a page.

It takes a URL apart, looks at the request and the response line by line, shows that HTTP/1.1, HTTP/2 and HTTP/3 share one meaning in different formats, and ends with what HTTPS protects and what it still leaves visible.

## A URL, Piece by Piece

[RFC 3986 §3](https://www.rfc-editor.org/rfc/rfc3986.html#section-3) defines the parts of a URL (a URI, in its terms):

```text
https://example.com:8443/search/results?q=dns&page=2#top
\___/   \______________/\_____________/ \__________/ \_/
scheme      authority        path          query    fragment
        (host and port)
```

- The **scheme** says which protocol to use.
- The **authority** is the host, plus a port if it isn't the default ([§3.2](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2)). The defaults are 80 for `http` and 443 for `https` ([RFC 9110 §4.2.1 and §4.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-4.2.2)).
- The **path** and **query** say what is being asked for.
- The **fragment** points to a part of the page, and is never sent to the server: [RFC 9110 §7.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-7.1) says "fragment identifiers are reserved for client-side processing".

"Not sent to the server" does not mean private, though. Scripts running on the page and browser extensions can read the fragment ([RFC 9110 §17.11](https://www.rfc-editor.org/rfc/rfc9110.html#section-17.11)).

## The Request: Method, Target, Headers, Body

In HTTP/1.1, a request is plain text ([RFC 9112 §2.1](https://www.rfc-editor.org/rfc/rfc9112.html#section-2.1) and [§3](https://www.rfc-editor.org/rfc/rfc9112.html#section-3)): a **request line** with the method, the target and the version; then **header fields**, one per line; then an empty line; then an optional **body**.

```text
GET /search/results?q=dns&page=2 HTTP/1.1
Host: example.com
User-Agent: curl/8.7.1
Accept: */*

```

The `Host` header is required: a client "MUST send a Host header field ... in all HTTP/1.1 request messages" ([RFC 9112 §3.2](https://www.rfc-editor.org/rfc/rfc9112.html#section-3.2)). It is what lets one server, on one IP address, host many sites. Other common headers:

- `User-Agent` identifies the client software ([RFC 9110 §10.1.5](https://www.rfc-editor.org/rfc/rfc9110.html#section-10.1.5)).
- `Accept` lists the formats the client would like back (§12.5.1).
- `Content-Type` describes the format of a body (§8.3). It appears in requests that carry a body, such as a form submission, as well as in responses.

The **method** says what the client wants done. RFC 9110 sorts methods by two properties ([§9.2.1 and §9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.1)):

- **Safe** methods are essentially read-only: GET and HEAD ask for something without changing it.
- **Idempotent** methods are those where sending the same request twice has the same effect as sending it once: the safe methods, plus PUT and DELETE.
- **POST** is neither. Submitting an order twice may create two orders, which is why browsers warn before resending a form.

A GET request normally has no body. HTTP doesn't forbid one, but it has no defined meaning, and some servers reject it ([RFC 9110 §9.3.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.3.1)).

## The Response: Status Codes and Headers

The response starts with a status line, such as `HTTP/1.1 200 OK`, then headers, an empty line and the body. The three-digit status code falls into one of five classes ([RFC 9110 §15](https://www.rfc-editor.org/rfc/rfc9110.html#section-15)):

| Class | Meaning | Examples |
| --- | --- | --- |
| 1xx | Informational: still working | |
| 2xx | Success | 200 OK |
| 3xx | Redirection, or further action needed | 301 Moved Permanently, 304 Not Modified |
| 4xx | Client error: the request was wrong | 404 Not Found |
| 5xx | Server error: the server failed | 500 Internal Server Error |

One code trips people up. **304 Not Modified** is in the 3xx class, but it is not a redirect: it answers a request that said "I have a cached copy from this time", and it means "your cached copy is still good" ([§15.4.5](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.4.5)).

HTTP itself keeps no memory between requests. **Cookies** add some: a response can include a `Set-Cookie` header, and the browser then sends the stored cookies back in a `Cookie` header on later requests to that site ([RFC 6265 §4.1 and §4.2](https://www.rfc-editor.org/rfc/rfc6265.html#section-4.1)). That is how a site remembers that a visitor is signed in.

## One Meaning, Several Versions

There are three major versions of HTTP in use, and they agree on everything above. [RFC 9110 §1.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-1.2) says "All three major versions of HTTP rely on the semantics defined by this document": the same methods, status codes and header meanings.

What differs is the format on the wire:

- **HTTP/1.1** sends text, as shown above, over TCP.
- **HTTP/2** sends the same messages as binary frames, and many requests can share one TCP connection ([RFC 9113 §1](https://www.rfc-editor.org/rfc/rfc9113.html#section-1)).
- **HTTP/3** does the same over QUIC, from post 4 ([RFC 9114 §1](https://www.rfc-editor.org/rfc/rfc9114.html#section-1)).

In HTTP/2 and HTTP/3 there is no text request line and usually no `Host` line. Their place is taken by **pseudo-headers** such as `:method`, `:path` and `:authority` ([RFC 9113 §8.3](https://www.rfc-editor.org/rfc/rfc9113.html#section-8.3), [RFC 9114 §4.3](https://www.rfc-editor.org/rfc/rfc9114.html#section-4.3)). Same meanings, carried in a different format.

## HTTPS: What TLS Protects, and What It Doesn't

**HTTPS** is HTTP sent inside a TLS connection. The current TLS 1.3 specification, [RFC 9846](https://www.rfc-editor.org/rfc/rfc9846.html#section-1) (which obsoletes RFC 8446), lists in §1 what TLS provides: the server is authenticated, data "is only visible to the endpoints" (confidentiality), and it "cannot be modified by attackers without detection" (integrity). The same section notes a limit: "TLS does not hide the length of the data it transmits".

So HTTPS hides the path, query, headers and body; observers on the network can usually still see which site you connect to. [RFC 8744 §1](https://www.rfc-editor.org/rfc/rfc8744.html#section-1) lists how: by "looking at DNS requests, looking at IP addresses in packet headers, and looking at the data stream". The last refers to the **Server Name Indication (SNI)** ([RFC 6066 §3](https://www.rfc-editor.org/rfc/rfc6066.html#section-3)): to pick the right certificate, the browser names the site at the start of the TLS handshake, and, as RFC 8744 §1 puts it, that name "is transmitted in cleartext".

**Encrypted Client Hello (ECH)**, standardized in [RFC 9849](https://www.rfc-editor.org/rfc/rfc9849.html#section-1) in March 2026, can hide the name, where both the browser and the server support it. With ECH the browser builds two versions of its first handshake message, the ClientHello. The "inner" ClientHello, including the real server name, is encrypted and carried inside an "outer" ClientHello, which still shows a public name, usually the provider's ([RFC 9849 §3.2](https://www.rfc-editor.org/rfc/rfc9849.html#section-3.2) and [§6.1](https://www.rfc-editor.org/rfc/rfc9849.html#section-6.1)). From the handshake alone, an observer learns which provider you connect to, but not which of its sites. RFC 9849 itself notes that ECH "is not in itself sufficient to protect the identity of the server": plain DNS lookups and the server's IP address can still give it away.

Two more common beliefs need correcting:

- **The padlock.** The padlock means the connection is encrypted and the server proved it controls that name; a phishing site can have one too. It says nothing about whether the site is honest. (Even HSTS, which makes a browser insist on HTTPS, "is not a defense against phishing per se", as [RFC 6797 §2.3.2.1](https://www.rfc-editor.org/rfc/rfc6797.html#section-2.3.2.1) puts it.)
- **"POST is more secure than GET."** Neither is encrypted without HTTPS. GET puts data in the URL, which ends up in logs and browser history, so send sensitive data in a POST body. RFC 9110 §17.9 puts it well: "URIs are intended to be shared, not secured, even when they identify secure resources."

> [!TIP]
> **HSTS** (HTTP Strict Transport Security, [RFC 6797](https://www.rfc-editor.org/rfc/rfc6797.html#section-5.2)) is a response header that tells the browser to use only HTTPS for that host, for as long as the site says. After the browser has seen it once, it stops sending the plain `http://` requests that could be intercepted. The very first visit is still exposed unless the site is on the browser's built-in preload list ([RFC 6797 §14.6](https://www.rfc-editor.org/rfc/rfc6797.html#section-14.6)).

## Try It: curl -v

`curl -v` prints the request it sends (lines starting `>`) and the response it gets (lines starting `<`). Forcing HTTP/1.1 shows the text format. Here is the shape on macOS, trimmed, with values that vary between runs replaced by `...`:

```text
$ curl -v --http1.1 https://example.com/ -o /dev/null
...
> GET / HTTP/1.1
> Host: example.com
> User-Agent: curl/8.7.1
> Accept: */*
> 
< HTTP/1.1 200 OK
< Date: ...
< Content-Type: text/html; charset=utf-8
...
```

The request is exactly the format above: request line, `Host`, `User-Agent`, `Accept`, and an empty line (no body, since it is a GET). The response starts with its status line and headers. Other response headers seen on this run were `Server`, `Last-Modified`, `Age` and caching headers; their values vary.

Without `--http1.1`, curl may agree HTTP/2 with the server, and the trimmed output looks like this:

```text
$ curl -v https://example.com/ -o /dev/null
...
* ALPN: server accepted h2
...
* [HTTP/2] [1] [:method: GET]
* [HTTP/2] [1] [:scheme: https]
* [HTTP/2] [1] [:authority: example.com]
* [HTTP/2] [1] [:path: /]
...
> GET / HTTP/2
> Host: example.com
...
< HTTP/2 200 
< content-type: text/html; charset=utf-8
...
```

The `[HTTP/2]` lines show the pseudo-headers that actually go on the wire. curl still prints the request in the familiar text form for readability, but on the wire it is the binary frames that carry `:method`, `:path` and `:authority`. Same meaning, different format.

## What to Take Away

```text
- A URL is scheme, authority, path, query and fragment; the fragment isn't sent.
- An HTTP/1.1 request: request line, headers (Host required), empty line, optional body.
- GET is safe, PUT and DELETE are idempotent, POST is neither.
- Five status classes; 304 is "your cache is still good", not a redirect.
- HTTP/1.1, /2 and /3: same meanings, different formats.
- HTTPS hides the path, headers and body, not usually which site you visit.
- The padlock means encrypted and the right name, not trustworthy.
```

That completes the trip. To put the whole series together in one sequence, play the free story [What happens when you enter a URL](https://quiz.cswithvarun.com/#/story/url-journey), which follows a request from the address bar to the page. **Go deeper** (part of a paid plan): [How HTTPS keeps you safe](https://quiz.cswithvarun.com/#/story/https-safety), [The TLS handshake, step by step](https://quiz.cswithvarun.com/#/story/tls-handshake), and the [Web application security](https://quiz.cswithvarun.com/#/cyber-security/web-security) topic.

**Next:** this is the last post in Networking 101. The series box above lists all five posts, to go back over any of them.
