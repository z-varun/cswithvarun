---
layout: post
title: "Networking 101: TCP, UDP and Ports"
date: 2026-12-08 09:30:00 +0530
tags: [Networking, Networking 101, TCP, UDP, QUIC]
description: "How the transport layer gets data to the right program: port numbers, TCP's handshake and reliable byte stream, UDP's minimal datagrams, and why QUIC builds a reliable transport on top of UDP."
excerpt: "How the transport layer gets data to the right program: port numbers, TCP's handshake and reliable byte stream, UDP's minimal datagrams, and why QUIC builds a reliable transport on top of UDP."
series: networking-101
---

*Previously in this series: [Networking 101: DNS, From a Name to an Address](/blog/2026/12/08/networking-101-dns-from-name-to-address/), on how a name such as example.com becomes an IP address.*

An IP address gets a packet to the right computer, or more exactly to the right network interface. But a computer runs many programs at once: a browser with a dozen tabs, a mail client, a chat app, background updates. Something has to deliver each piece of data to the right one.

That is the job of the transport layer, the second layer from the top in the TCP/IP model from post 1. This post covers port numbers, the two classic transport protocols, TCP and UDP, and QUIC, a newer transport that runs on top of UDP.

## Ports: Getting Data to the Right Program

A **port** is a 16-bit number, so it runs from 0 to 65535 ([RFC 9293 §3.1](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.1)). Every TCP or UDP header carries a source port and a destination port. [RFC 7605 §5](https://www.rfc-editor.org/rfc/rfc7605.html#section-5) describes their two jobs: telling apart the different conversations on one host, and identifying the service a client wants to reach.

A TCP connection is identified by both of its ends, each an IP address plus a port. [RFC 9293 §3.4.1](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.4.1) puts it as "A connection is defined by a pair of sockets", where a socket is an address and port together:

```text
Client 192.0.2.25 port 51000  <---->  Server 192.0.2.10 port 443
```

That is why one browser can hold several connections to the same server at once: each uses a different port on the client side. TCP and UDP also have separate sets of ports, so TCP port 53 and UDP port 53 are two different ports.

IANA keeps the [registry of service names and port numbers](https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml), divided into three ranges by [RFC 6335 §6](https://www.rfc-editor.org/rfc/rfc6335.html#section-6):

| Range | Name | Used for |
| --- | --- | --- |
| 0–1023 | System Ports | Well-known services, such as 53 (domain), 80 (http) and 443 (https) |
| 1024–49151 | User Ports | Other registered services |
| 49152–65535 | Dynamic Ports | Never registered; free for temporary use |

When a client opens a connection, its operating system picks a temporary source port for it. That port does not always come from the Dynamic range: [RFC 6056 §3.2](https://www.rfc-editor.org/rfc/rfc6056.html#section-3.2) recommends choosing from the whole range 1024–65535, and systems differ.

The registry records conventions, not rules. In the words of [RFC 7605 §7.4](https://www.rfc-editor.org/rfc/rfc7605.html#section-7.4), "any service can be run on any port". A web server on port 8080 works fine; the client just has to know to ask there.

## TCP: A Reliable, Ordered Byte Stream

[RFC 9293](https://www.rfc-editor.org/rfc/rfc9293.html), which replaced the original RFC 793 in 2022, sums up what TCP gives programs in §2.2: "TCP provides a reliable, in-order, byte-stream service to applications." The program writes bytes in at one end and reads the same bytes, in the same order, out of the other, even though IP underneath may lose, duplicate or reorder packets.

Before any data flows, the two sides set up the connection with the **three-way handshake** ([RFC 9293 §3.5](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.5)):

```text
Client                                   Server
  | --- SYN (my sequence starts at x) ---> |
  | <-- SYN,ACK (mine at y; got x) ------- |
  | --- ACK (got y) ---------------------> |
  |        connection established          |
```

Each side picks a starting sequence number and learns the other's. From then on, **sequence numbers count bytes, not packets** ([RFC 9293 §3.4](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.4)). The receiver sends acknowledgments that are cumulative: "I have everything up to byte n". Data that is not acknowledged in time is sent again ([§3.8](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.8)). Missing bytes are filled in and out-of-order segments are put back in order before the program sees them.

Closing is done one direction at a time ([§3.6](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.6)). A side that has finished sending sends a **FIN**; the other side acknowledges it and can keep sending until it sends its own FIN. One FIN does not close the whole connection: each side closes its own direction. A **RST** is different: it aborts the connection at once.

A TCP connection is not a reserved path through the network. RFC 9293 §4 calls it "A logical communication path identified by a pair of sockets": it is state kept by the two endpoints (sequence numbers, what has been acknowledged). The routers in between forward each packet on its own, as in post 1.

TCP also slows down so as not to overwhelm the receiver (flow control) or the network (congestion control). Both matter in practice but are beyond this post.

## UDP: Small, Fast and Unguaranteed

**UDP** is the minimal transport. Its header, defined in [RFC 768](https://www.rfc-editor.org/rfc/rfc768.html), has four fields: source port, destination port, length and checksum. RFC 768 says it plainly: "delivery and duplicate protection are not guaranteed." There is no handshake and no connection ([RFC 8085 §1](https://www.rfc-editor.org/rfc/rfc8085.html#section-1)): a program sends a datagram, and it either arrives or it doesn't.

"UDP is worse than TCP" misses the point. UDP leaves out reliability on purpose, and programs that need some of it add exactly the parts they need ([RFC 8085 §3.3](https://www.rfc-editor.org/rfc/rfc8085.html#section-3.3)). DNS (post 3) sends a small question and resends it if no answer comes. Live audio and video would rather skip a lost packet than wait for a late one. And QUIC builds a whole new transport on top of UDP.

## QUIC: Reliable Streams on Top of UDP

**QUIC** ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000.html#section-1)) runs inside UDP datagrams and provides what TCP provides, reliable ordered delivery, plus encryption built in.

Two details are easy to get wrong:

- QUIC carries many **streams** in one connection. Data is in order within each stream, but not across streams, so a lost packet holds up only the stream it belongs to.
- QUIC encrypts "as much of each packet as is practical" ([RFC 9000 §1](https://www.rfc-editor.org/rfc/rfc9000.html#section-1)). Some header fields stay visible so the packet can be delivered.

**HTTP/3** runs over QUIC ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114.html#section-1)). It usually uses UDP port 443, but "Servers MAY serve HTTP/3 on any UDP port" ([RFC 9114 §3.1](https://www.rfc-editor.org/rfc/rfc9114.html#section-3.1)).

## Ports and Firewalls

Firewalls often allow or block traffic by port, and that is useful, but it has limits. A rule that blocks a port stops traffic reaching that port; it does not stop the program, which may listen elsewhere. [RFC 7605 §8](https://www.rfc-editor.org/rfc/rfc7605.html#section-8) warns against relying on port numbers alone "to manage firewall traffic".

> [!WARNING]
> "Port 443 means encrypted" is wrong. Encryption comes from TLS or QUIC, not from the number: anything can listen on 443, and HTTPS can run on other ports. RFC 7605 §8 puts it this way: "Using assigned numbers for port filtering isn't a substitute for authentication, encryption, and integrity protection."

## Try It: nc and curl

`nc` (netcat) with `-z` opens a TCP connection, completing the handshake, and closes it again without sending data. On macOS:

```text
$ nc -vz example.com 443
Connection to example.com port 443 [tcp/https] succeeded!
```

"Succeeded" means the three-way handshake completed. `[tcp/https]` is the name the system's services list gives TCP port 443, which is the registry's convention showing through.

`curl -v` prints each step it takes. The first lines show DNS (post 3), then TCP (this post). The shape on macOS, with addresses replaced by documentation addresses:

```text
$ curl -v https://example.com/ -o /dev/null
* Host example.com:443 was resolved.
* IPv6: 2001:db8::10
* IPv4: 192.0.2.10, 192.0.2.11
*   Trying [2001:db8::10]:443...
* Connected to example.com (2001:db8::10) port 443
...
```

The name resolved to both IPv6 and IPv4 addresses, curl tried one, and "Connected" means the TCP handshake with port 443 succeeded. What comes next in that output, the TLS handshake and the HTTP request, is the subject of the last post.

## What to Take Away

```text
- Ports (16-bit) get data to the right program; a connection is two address:port pairs.
- Port numbers are conventions: any service can run on any port.
- TCP: handshake, byte-counted sequence numbers, acknowledgments, resending, FIN each way.
- A connection is state at the two ends, not a reserved path.
- UDP leaves out reliability on purpose; DNS, live media and QUIC use it.
- QUIC: reliable, encrypted streams over UDP; HTTP/3 runs on it.
- Port 443 doesn't mean encrypted.
```

The free story [What happens when you enter a URL](https://quiz.cswithvarun.com/#/story/url-journey) includes the TCP connection as one step of a whole request. **Go deeper** (part of a paid plan): the story [A TCP connection, start to finish](https://quiz.cswithvarun.com/#/story/tcp-connection) covers the handshake, acknowledgments and closing in detail, [UDP, and a QUIC connection on top of it](https://quiz.cswithvarun.com/#/story/udp-and-quic) covers QUIC, and the [Firewalls, IDS/IPS and VPNs](https://quiz.cswithvarun.com/#/cyber-security/firewalls-ids-vpn) topic has practice questions on filtering by port.

**Next in this series:** [*Networking 101: HTTP and HTTPS, What a Request Carries*](/blog/2026/12/08/networking-101-http-and-https/), the last post, on what travels inside that connection.
