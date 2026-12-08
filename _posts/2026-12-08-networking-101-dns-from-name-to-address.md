---
layout: post
title: "Networking 101: DNS, From a Name to an Address"
date: 2026-12-08 09:20:00 +0530
tags: [Networking, Networking 101, DNS, Fundamentals]
description: "How a name such as example.com becomes an IP address: the tree of zones, stub and recursive resolvers, referrals down to the authoritative servers, the common record types, and why caching and TTLs explain most of DNS's surprises."
excerpt: "How a name such as example.com becomes an IP address: the tree of zones, stub and recursive resolvers, referrals down to the authoritative servers, the common record types, and why caching and TTLs explain most of DNS's surprises."
series: networking-101
---

*Previously in this series: [Networking 101: IP Addresses, Subnets and NAT](/blog/2026/12/08/networking-101-ip-addresses-subnets-nat/), on how an IPv4 address splits into network and host parts and how NAT lets many devices share one public address.*

Packets travel to IP addresses, but people type names. When `ping example.com` printed an address in the first post, something had already turned the name into that address. That something is the **Domain Name System (DNS)**.

This post explains how DNS is organized as a tree, who asks whom during a lookup, which record types answer which questions, and why caching explains most of the surprises people meet when they change a DNS record.

## A Tree of Names, Split into Zones

[RFC 1034 §3.1](https://www.rfc-editor.org/rfc/rfc1034.html#section-3.1) starts with the shape: "The domain name space is a tree structure." A name is read from right to left, from the root down:

```text
                (root)
              /   |    \
           com   org   net ...
          /   \
    example   ...
       |
      www          www.example.com.
```

The tree is too big for one organization to run, so it is split into **zones**. The owner of a zone can "delegate new subzones under its zone" (RFC 1034 §4.2): the root delegates `com` to the operator of `.com`, which delegates `example.com` to whoever registered it, and so on. Each zone is served by its own **authoritative servers**, which hold the real records for it.

At the top, [IANA manages the root zone](https://www.iana.org/domains/root). Its [list of root servers](https://www.iana.org/domains/root/servers) names "13 named authorities", `a.root-servers.net` to `m.root-servers.net`. The common phrase "there are 13 root servers" is misleading: there are 13 named root server identities, and behind them run hundreds of servers worldwide.

## Who Asks Whom: Stub and Recursive Resolvers

A lookup involves three kinds of participant, all defined in [RFC 9499 §6](https://www.rfc-editor.org/rfc/rfc9499.html#section-6):

- The **stub resolver**, part of the operating system on a laptop or phone. It does not do the lookup itself; it asks a recursive resolver and waits for the final answer.
- The **recursive resolver**, usually run by the network, the internet provider or a public DNS service. It does the actual work and caches what it learns.
- The **authoritative servers**, which hold the records for each zone and answer for that zone only.

The recursive resolver works down the tree by following **referrals** ([RFC 9499 §4](https://www.rfc-editor.org/rfc/rfc9499.html#section-4), [RFC 1034 §5.3.3](https://www.rfc-editor.org/rfc/rfc1034.html#section-5.3.3)). Asked for `www.example.com`, a resolver with an empty cache asks a root server, which refers it to the `.com` servers; they refer it to the servers for `example.com`, which give the answer.

```text
Laptop (stub) --> Recursive resolver --> root server:        "ask the .com servers"
                                     --> .com server:        "ask example.com's servers"
                                     --> example.com server: "here is the address"
Laptop (stub) <-- Recursive resolver (caches every step)
```

In practice the resolver rarely starts at the root. It starts from the closest servers it already knows about (at worst, the root). RFC 1034 §5.3.3 describes looking for the best servers "starting at SNAME, then the parent domain name of SNAME, the grandparent, and so on toward the root". If it already knows the `.com` servers from an earlier lookup, it skips the root.

Before DNS is asked at all, many systems check a local **hosts file**, a plain list of names and addresses. The order is up to the operating system and can be configured; on Linux with glibc, for example, a line such as `hosts: files dns` in [`/etc/nsswitch.conf`](https://sourceware.org/glibc/manual/latest/html_node/NSS-Configuration-File.html) means "the hosts file first, then DNS".

## Common Record Types

Each answer is a **resource record**, and its type says what kind of data it holds. The common ones (full list in [IANA's registry](https://www.iana.org/assignments/dns-parameters/dns-parameters.xhtml#dns-parameters-4)):

| Type | Holds | Defined in |
| --- | --- | --- |
| A | An IPv4 address | RFC 1035 §3.4.1 |
| AAAA | An IPv6 address | RFC 3596 §2.2 |
| CNAME | The canonical (real) name, for an alias | RFC 1035 §3.3.1 |
| MX | A host that accepts mail for the domain, with a preference number | RFC 1035 §3.3.9 |
| NS | An authoritative name server for the zone | RFC 1035 §3.3.11 |
| TXT | Text, used for things such as domain verification | RFC 1035 §3.3.14 |

**CNAME** is the one beginners most often read backwards. In [RFC 1035 §3.3.1](https://www.rfc-editor.org/rfc/rfc1035.html#section-3.3.1), "The owner name is an alias." So in the record below, `www.example.com` is the alias, and `example.com` on the right is the canonical name the resolver looks up next:

```text
www.example.com.   3600   IN   CNAME   example.com.
```

For **MX**, "Lower values are preferred" (§3.3.9): mail goes to the lowest-numbered host first.

A CNAME can't share its name with any other record: RFC 1034 §3.6.2 says "If a CNAME RR is present at a node, no other data should be present", and [RFC 2181 §10.1](https://www.rfc-editor.org/rfc/rfc2181.html#section-10.1) repeats the rule. The top of a zone, its **apex** (`example.com` itself), always holds SOA and NS records (RFC 1034 §4.2.1). So a plain CNAME can't be placed at the apex.

## Caching and TTL

Every record carries a **TTL**, defined in [RFC 1035 §4.1.3](https://www.rfc-editor.org/rfc/rfc1035.html#section-4.1.3) as "the time interval (in seconds) that the resource record may be cached before it should be discarded". It is a maximum, not a promise; a resolver may drop a record earlier ([RFC 2181 §8](https://www.rfc-editor.org/rfc/rfc2181.html#section-8)).

Recursive resolvers cache every answer they receive and count its TTL down, "discarding old RRs whose TTL has expired" (RFC 1034 §5.3.2). They also cache "no such name" answers (NXDOMAIN), as [RFC 2308 §5](https://www.rfc-editor.org/rfc/rfc2308.html#section-5) describes, so a name that is looked up just before it is created can keep failing for a while.

This explains the myth that DNS changes "take 24 to 48 hours to propagate". Nothing is pushed out. Resolvers that cached the old answer keep using it until its TTL runs out, then ask again and get the new one.

> [!TIP]
> Before a planned change, such as moving a site to a new server, lower the record's TTL well in advance (at least one old TTL ahead). When the change happens, caches expire quickly. Raise the TTL again afterwards.

## UDP, TCP and Who Can See Your Lookups

DNS uses port 53, over both UDP and TCP ([RFC 1035 §4.2](https://www.rfc-editor.org/rfc/rfc1035.html#section-4.2)). Most queries fit in one UDP packet, but "DNS only uses UDP" is wrong: [RFC 7766 §5](https://www.rfc-editor.org/rfc/rfc7766.html#section-5) says "All general-purpose DNS implementations MUST support both UDP and TCP transport." TCP is used, for example, when an answer is too large for UDP. (Post 4 covers the difference between the two.)

Classic DNS is not encrypted. Anyone on the path between the stub and the recursive resolver can read every name looked up ([RFC 9076 §5.1](https://www.rfc-editor.org/rfc/rfc9076.html#section-5.1)). Two newer protocols encrypt that path: **DNS over TLS** ([RFC 7858](https://www.rfc-editor.org/rfc/rfc7858.html), port 853) and **DNS over HTTPS** ([RFC 8484](https://www.rfc-editor.org/rfc/rfc8484.html)). **DNSSEC** is a different thing: it lets a resolver check that answers have not been forged, but it does not hide them.

A browser may also use its own resolver settings, such as built-in DNS over HTTPS (RFC 9076 §6.1.1.2 calls these "application-specific encrypted DNS resolution settings"). So the command-line tools below can get a different answer from the browser.

## Try It: dig

`dig` asks the system's recursive resolver and prints the whole answer. Here is the shape of the output on macOS, trimmed to the main parts (addresses replaced with documentation addresses):

```text
$ dig example.com A

; <<>> DiG 9.10.6 <<>> example.com A
;; global options: +cmd
;; Got answer:
;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 41788
;; flags: qr rd ra; QUERY: 1, ANSWER: 2, AUTHORITY: 0, ADDITIONAL: 1
...
;; QUESTION SECTION:
;example.com.			IN	A

;; ANSWER SECTION:
example.com.		263	IN	A	192.0.2.10
example.com.		263	IN	A	192.0.2.11

;; Query time: 7 msec
;; SERVER: 192.0.2.1#53(192.0.2.1)
...
```

- `status: NOERROR` means the name exists and the query succeeded; a name that doesn't exist gives `NXDOMAIN`.
- In `flags`, `rd` is "recursion desired" (the stub asked the resolver to do the work) and `ra` is "recursion available" (the server answering supports recursive queries; [RFC 1035 §4.1.1](https://www.rfc-editor.org/rfc/rfc1035.html#section-4.1.1)).
- Each answer line is the name, the TTL in seconds, the class `IN` (internet), the type and the data. This name had two A records.
- `SERVER` is the recursive resolver that answered.

Run it again a few seconds later, and the TTL has gone down: on a second run three seconds later, `263` had become `260`. That is the resolver's cache counting down, not a fresh answer from the authoritative servers. To watch the referrals themselves, `dig +trace example.com` starts at the root and follows each step.

## What to Take Away

```text
- DNS is a tree split into zones; each zone has authoritative servers.
- 13 named root server identities, hundreds of servers behind them.
- The stub asks a recursive resolver, which follows referrals and caches everything.
- CNAME: the name on the left is the alias; the data is the canonical name.
- TTL is how long an answer may be cached; changes aren't pushed, caches expire.
- DNS uses UDP and TCP, and classic DNS is not encrypted.
```

The free story [What happens when you enter a URL](https://quiz.cswithvarun.com/#/story/url-journey) includes the lookup as one step of a whole request. **Go deeper** (part of a paid plan): the story [How DNS resolution works](https://quiz.cswithvarun.com/#/story/dns-resolution) follows a lookup step by step. For what goes wrong when records point at things that no longer exist, see the earlier posts [How a Dangling DNS Record Led to a Google Search Console Takeover](/blog/2026/08/08/dangling-dns-attack/) and [Retiring a Domain Without Leaving It Dangling](/blog/2026/11/22/retiring-a-domain-without-dangling-dns/).

**Next in this series:** [*Networking 101: TCP, UDP and Ports*](/blog/2026/12/08/networking-101-tcp-udp-ports/), on how data reaches the right program once it reaches the right computer.
