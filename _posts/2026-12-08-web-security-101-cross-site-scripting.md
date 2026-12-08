---
layout: post
title: "Web Security 101: Cross-Site Scripting and Output Encoding"
date: 2026-12-08 23:19:00 +0530
tags: [Web Security, Web Security 101, XSS, Output Encoding, OWASP]
description: "What cross-site scripting is (untrusted data that a browser ends up running as code), the stored, reflected and DOM-based forms, why the fix is encoding for the place the data lands rather than filtering input, and where safe DOM APIs, sanitizers and CSP fit."
excerpt: "What cross-site scripting is (untrusted data that a browser ends up running as code), the stored, reflected and DOM-based forms, why the fix is encoding for the place the data lands rather than filtering input, and where safe DOM APIs, sanitizers and CSP fit."
series: web-security-101
---

*Previously in this series: [Web Security 101: Cookies and Sessions](/blog/2026/12/08/web-security-101-cookies-and-sessions/), on how a session cookie keeps a visitor signed in and what each cookie attribute limits.*

The first two posts built walls. The same-origin policy keeps one origin's scripts away from another origin's data, and cookie attributes limit where a session cookie travels and who can read it. Both assume that the scripts running inside an origin are the ones the site meant to run.

**Cross-site scripting (XSS)** breaks that assumption. When a page lets text from a visitor, a URL or another service reach the browser as markup or code, that text runs inside the origin with everything the origin is allowed to do.

This post covers what XSS is, the three ways it is usually described, why the fix is encoding output for the place it lands, and which layers help when that fix is missed. It describes the flaw and its defenses only; the one example uses a harmless `<b>` tag.

## Data That Becomes Code

The [OWASP Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) defines it in its "XSS Defense Philosophy": "XSS happens when an application puts untrusted data into a page in a way that lets the browser treat it as code." It also says what counts as untrusted: "Untrusted data is anything your application did not create itself, such as form input, URL parameters, data stored by users, and responses from other services."

MITRE's weakness catalog names the same flaw [CWE-79](https://cwe.mitre.org/data/definitions/79.html), "Improper Neutralization of Input During Web Page Generation": "The product does not neutralize or incorrectly neutralizes user-controllable input before it is placed in output that is used as a web page that is served to other users."

Post 1 explained why this is serious. The browser trusts a script because of the page it runs in, not because of who wrote it. [RFC 6454 §8.3](https://www.rfc-editor.org/rfc/rfc6454.html#section-8.3), the origin specification, uses XSS as its example: "If an attacker can inject script content into an HTML document, those scripts will run with the authority of the document's origin". The same-origin policy can't help, because the injected script is already inside the origin.

The name is older than the problem it now describes. The OWASP cheat sheet's introduction says "Cross-Site Scripting (XSS) is a misnomer": the term has since "widened to include injection of basically any content."

> [!NOTE]
> XSS is not an attack on the server. The flaw is in the server's or the page's code, but the script runs in the visitor's browser, with the visitor's session.

## Three Ways In: Stored, Reflected, DOM-Based

CWE-79's extended description names three variants:

- **Reflected (Type 1).** An attacker "causes a victim to supply dangerous content to a vulnerable web application, which is then reflected back to the victim and executed by the web browser". The usual delivery is a crafted link: the dangerous content sits in a URL parameter, and the page echoes it back.
- **Stored (Type 2).** The content is saved, for example in a comment or a profile, and shown to whoever views it later. CWE-79 notes that "the optimal place to inject malicious content is in an area that is displayed to either many users or particularly interesting users", such as administrators.
- **DOM-based (Type 0).** The page's own JavaScript does the damage: "If the server-supplied script processes user-supplied data and then injects it back into the web page (such as with dynamic HTML), then DOM-based XSS is possible."

In DOM-based XSS the server may send nothing wrong at all. The page's script takes data, for example from the URL, and writes it into the page as HTML. If that data is in the part of the URL after `#`, the server never receives it: [RFC 9110 §7.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-7.1) says "fragment identifiers are reserved for client-side processing". Nothing unusual shows up in the server's logs.

These labels mix two questions. The [OWASP DOM based XSS Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html) separates them: "Stored and reflected describe how an attack payload reaches a victim; server-side and client-side describe where untrusted data is handled unsafely." A comment saved in a database and later written into the page by client-side script is stored and DOM-based at once.

## Encode for the Place the Data Lands

The XSS cheat sheet's defense philosophy, in two sentences: "Prefer safe APIs that treat data as text. When inserting data into a context that interprets syntax, use the appropriate context-specific output encoding."

**Output encoding** turns characters that the browser would read as syntax into a form it shows as plain text. Between two HTML tags, the cheat sheet's "HTML Contexts" section says to "use HTML entity encoding for that variable", and lists five characters:

| Character | Entity |
| --- | --- |
| `&` | `&amp;` |
| `<` | `&lt;` |
| `>` | `&gt;` |
| `"` | `&quot;` |
| `'` | `&#x27;` |

That table covers one context only. The browser parses HTML text, attribute values, URLs, JavaScript and CSS by different rules, and each needs its own handling. Even an attribute is not one context: "Attributes containing URLs, CSS, HTML, or JavaScript need controls for those additional contexts." Some places can't be made safe by encoding at all, such as directly in a script or inside an HTML comment. The cheat sheet's "Dangerous Contexts" section: "Don't place variables into dangerous contexts as even with output encoding, it will not prevent an XSS attack fully." Its per-context rules are the place to look for anything beyond HTML text.

Two consequences follow:

- **Encode on output, not once on input.** The same stored text may go into an HTML page, an attribute, a URL and a JSON response, and each needs its own handling. Text encoded for HTML when it was saved is wrong for the other three.
- **Validation is not encoding.** The cheat sheet: "Input validation can enforce expected formats, but it does not replace these protections." Validation checks that a value is the right shape. Encoding makes sure that whatever the value is, the browser shows it as text. A name like O'Brien is valid input and still has to be encoded.

The hard part is not the encoding but doing it everywhere. "Coverage is what matters: an application that protects 99 places and misses one is still vulnerable." That is why the cheat sheet recommends frameworks that escape every value by default, "because it does not depend on deciding correctly which data is untrusted."

Frameworks also have escape hatches that turn that protection off. The cheat sheet's "Framework Security" list includes "React’s dangerouslySetInnerHTML without sanitizing the HTML" and "Angular’s bypassSecurityTrustAs* functions". Each use of one is a place to review.

## Safe DOM APIs and Sanitizers

In the browser, the simplest fix is to avoid HTML parsing altogether. The XSS cheat sheet's "Safe Sinks" section: "Try to refactor your code to remove references to unsafe sinks like innerHTML, and instead use textContent or value." The DOM cheat sheet's Rule #6 says the same: "The most fundamental safe way to populate the DOM with untrusted data is to use the safe assignment property textContent."

`textContent` doesn't encode anything; it creates a text node, so the browser never reads the value as markup. The XSS cheat sheet adds: "Pass the original text without pre-encoding it." Encoding a value and then putting it into `innerHTML` is a common half-fix. If the goal is text, set `textContent` and skip HTML altogether.

Sometimes users are meant to write formatting, such as bold text and links in a forum post. Encoding would show their tags as literal characters, so the cheat sheet recommends **HTML sanitization** instead: it "will strip dangerous HTML from a variable and return a safe string of HTML." The cheat sheet names DOMPurify as its example, and warns about what happens next: "If you sanitize content and then modify it afterwards, you can easily void your security efforts." Sanitize last, just before the HTML is used.

Output from an API or a language model counts as untrusted data too: it is one of the "responses from other services" in the definition above, and gets the same handling as anything a visitor types.

## Layers Behind the Fix

Encoding, safe APIs and sanitizing remove the flaw. Other controls limit what a missed one can do.

- **Content-Security-Policy.** Post 5 covers it. Its own specification sets the expectation in [CSP Level 3 §1](https://www.w3.org/TR/CSP3/#intro): "CSP is not intended as a first line of defense against content injection vulnerabilities. Instead, CSP is best used as defense-in-depth. It reduces the harm that a malicious injection can cause, but it is not a replacement for careful input validation and output encoding."
- **HttpOnly cookies.** Post 2 showed that HttpOnly keeps page scripts from reading the session cookie. Injected script still runs, and can still send requests that carry the cookie, as the user. The XSS cheat sheet says cookie attributes "don’t prevent the execution of malicious content or address the root cause of the vulnerability."
- **Web application firewalls.** "WAFs can provide an additional layer of defense, but they cannot reliably prevent all XSS attacks or fix vulnerable application code. They may miss DOM-based XSS that occurs entirely in the browser." (XSS cheat sheet, "Other Controls").

Finding the flaw is a separate job. CSP violation reports, covered in post 5, can show the browser blocking script the page didn't expect. Code review and testing find the unencoded output itself; [Penetration Testing 101: Testing a Web Application](/blog/2026/12/08/pen-testing-101-testing-web-applications/) describes the input-handling questions testers ask.

> [!WARNING]
> A layer that blocks most attempts is not a fix. While the unencoded output is in the code, an input the layer doesn't catch can still reach it.

## Try It: Raw and Encoded Output

This needs Node.js and nothing else. Save these lines as `escape-demo.mjs`; they print one comment twice, once as typed and once HTML-encoded:

```text
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;",
     '"': "&quot;", "'": "&#x27;" })[c]);
const comment = 'Great post <b>thanks</b> & "see you"';
console.log("raw:     <p>" + comment + "</p>");
console.log("encoded: <p>" + escapeHtml(comment) + "</p>");
```

Running `node escape-demo.mjs` prints:

```text
raw:     <p>Great post <b>thanks</b> & "see you"</p>
encoded: <p>Great post &lt;b&gt;thanks&lt;/b&gt; &amp; &quot;see you&quot;</p>
```

A browser given the raw line would show "thanks" in bold: the visitor's text has become markup. Given the encoded line, it shows the characters exactly as typed, angle brackets included. The harmless `<b>` tag stands in for any markup.

Context matters even for valid input. With the same function, a script that puts the name O'Brien into a single-quoted attribute prints:

```text
<input value='O'Brien'>
<input value='O&#x27;Brien'>
```

In the first line the apostrophe ends the attribute value after the "O", and the rest of the name is read as part of the tag. In the second, the value is the whole name.

In a browser, `element.textContent = comment` has the same visible effect as the encoded line, without any encoding function: the value goes in as text and is never parsed as HTML. A real application should use its framework's encoder or a maintained library rather than a hand-written function like this one.

## What to Take Away

- XSS is untrusted data that the browser ends up treating as code; it then runs with the page's origin and the visitor's session.
- Stored and reflected describe how the data arrives; server-side and DOM-based describe where it was mishandled.
- Encode on output, for the context the data lands in. Validation checks shape; it doesn't replace encoding.
- In the browser, prefer `textContent` and other text sinks over `innerHTML`. Sanitize user-written HTML last.
- CSP, HttpOnly and WAFs reduce the harm of a missed spot. They don't remove it.

**Go deeper** (part of a paid plan): the [Web application security](https://quiz.cswithvarun.com/#/cyber-security/web-security) topic has practice questions on XSS types, output encoding and sanitizing.

**Next in this series:** [*Web Security 101: Cross-Site Request Forgery and CORS*](/blog/2026/12/08/web-security-101-csrf-and-cors/), on why a browser sends a request to your site when another site asks it to, and what CORS does and doesn't control.
