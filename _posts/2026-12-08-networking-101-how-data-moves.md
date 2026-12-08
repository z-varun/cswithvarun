---
layout: post
title: "Networking 101: How Data Moves: Layers, Packets and Addresses"
date: 2026-12-08 09:00:00 +0530
tags: [Networking, Networking 101, TCP/IP, Fundamentals]
description: "What happens to a message between two computers: the four layers of the Internet's protocol suite, how each wraps the data in its own header, and how MAC and IP addresses each get a packet one step closer."
excerpt: "What happens to a message between two computers: the four layers of the Internet's protocol suite, how each wraps the data in its own header, and how MAC and IP addresses each get a packet one step closer."
series: networking-101
---

*This is the first post in Networking 101, a five-part series for students and developers who are new to networking. It starts with how data moves; later posts cover addresses and subnets, DNS, TCP and UDP, and HTTP.*

Every time a browser loads a page, a message leaves one computer and arrives at another, often on the other side of the world. In between, it is wrapped, labeled, handed from device to device and unwrapped again, and none of that is visible from the browser.

This post follows one message on that trip: the layers that each do one part of the job, the headers they add, and the two kinds of address that get a packet from one network to the next. It ends with two commands, `ping` and `traceroute`, that make some of it visible.

## Two Models: TCP/IP and OSI

The internet runs on the TCP/IP protocol suite, which has four layers of its own. [RFC 1122 §1.1.3](https://www.rfc-editor.org/rfc/rfc1122.html#page-8) lists them as "the protocol layers used in the Internet architecture":

```text
Application   HTTP, DNS, SMTP ...    what the program wants to say
Transport     TCP, UDP               which program, and (for TCP) reliability
Internet      IP                     which host, across many networks
Link          Ethernet, Wi-Fi ...    the next device on this one link
```

The other model in every textbook is the seven-layer OSI model. It is a reference model, used to describe and compare networks. Its standard, [ITU-T X.200](https://www.itu.int/rec/T-REC-X.200-199407-I/en), says "the Reference Model contains seven layers" and that it is not intended "to serve as an implementation specification". The internet was not built from it.

OSI still matters because of its vocabulary. When engineers say a switch works at "layer 2" or a router at "layer 3", those numbers come from OSI. The two models line up roughly: TCP/IP's application layer "combines the functions of the top two layers -- Presentation and Application -- of the OSI reference model" (RFC 1122 §1.1.3), its transport and internet layers match OSI's layers 4 and 3, and its link layer covers what OSI splits into data link and physical.

## Encapsulation: Each Layer Adds a Header

On the way down the stack, each layer usually wraps whatever it receives from the layer above in a header of its own. This is **encapsulation**. [RFC 1122 §1.3.3](https://www.rfc-editor.org/rfc/rfc1122.html#page-17) describes it in plain terms: a transport-layer message "must be encapsulated inside a datagram", and a frame "consists of a link-layer header followed by a packet". [RFC 1180 §2.5](https://www.rfc-editor.org/rfc/rfc1180.html#section-2.5), an informational tutorial, says the same: "Each module or driver adds its header to the message as the message passes down through the protocol stack."

The data gets a different name at each layer:

```text
Application data                              e.g. an HTTP request
[TCP header][data]                            a segment (a datagram, for UDP)
[IP header][TCP header][data]                 a packet
[Ethernet header][IP][TCP][data][FCS]         a frame, on the wire
```

On the receiving side the process runs in reverse: each layer reads its own header, removes it and passes the rest up.

Two details keep this picture honest. Ethernet adds a trailer as well as a header, the frame check sequence (FCS) used to detect damaged frames. And the application layer has no header of its own in this scheme; an application protocol such as HTTP has its own format, but the stack does not add anything for it.

## IP Addresses Get a Packet Across Networks

The IP header carries the information needed to cross from network to network. An IPv4 header ([RFC 791 §3.1](https://www.rfc-editor.org/rfc/rfc791.html#section-3.1)) includes a **source address**, a **destination address** and a **Time to Live (TTL)**.

The TTL stops a packet from circling forever if routes go wrong. Under [RFC 1812 §5.3.1](https://www.rfc-editor.org/rfc/rfc1812.html#section-5.3.1), "When a router forwards a packet, it MUST reduce the TTL by at least one", and a packet whose TTL reaches zero is discarded. In the RFC's words, "the TTL is effectively a hop count limit".

IP makes no promise that a packet arrives. RFC 1122 §1.1.3 is blunt: "IP datagrams may arrive at the destination host damaged, duplicated, out of order, or not at all." This is usually called **best-effort** delivery. Anything more reliable, such as resending lost data, is the job of a layer above (TCP, in post 4).

An IP address is assigned to a network interface, not to a whole computer. [RFC 4291 §2.1](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.1) says IPv6 addresses are "assigned to interfaces, not nodes", and IPv4 works the same way. A laptop with both Wi-Fi and Ethernet connected can have one address on each.

## MAC Addresses Get a Frame Across One Link

IP addresses get a packet across many networks, but each step of the trip happens on one local link, such as an Ethernet segment or a Wi-Fi network. On that link, devices are addressed by their **MAC address**.

A typical MAC address is a 48-bit identifier, which the IEEE calls an EUI-48. Its [guidelines](https://standards-support.ieee.org/hc/en-us/articles/4888705676564-Guidelines-for-Use-of-Extended-Unique-Identifier-EUI-Organizationally-Unique-Identifier-OUI-and-Company-ID-CID) explain that manufacturers build them from an organizationally unique identifier assigned by the IEEE: "The OUI is a 24-bit (three octet) sequence." Not every MAC address is globally unique, though. One bit marks an address as locally administered, and as the same page says, "Local addresses are not globally unique."

To send a packet to a neighbor, a host needs that neighbor's MAC address, but it usually only knows the IP address. On IPv4 networks, the **Address Resolution Protocol (ARP)** fills the gap. [RFC 826](https://www.rfc-editor.org/rfc/rfc826.html) describes it as a way to "translate an address A in protocol P's address space into a 48.bit Ethernet address": the host broadcasts "who has this IP address?", and the owner replies with its MAC address. IPv6 uses Neighbor Discovery for the same job.

## The First Hop: Local or Through the Gateway

Before sending anything, a host decides where the first hop goes. It compares the destination address with its own address and subnet mask (post 2 explains masks). [RFC 1122 §3.3.1](https://www.rfc-editor.org/rfc/rfc1122.html#page-47) gives the rule: "If the destination is on a connected network, the datagram is sent directly to the destination host; otherwise, it has to be routed to a gateway".

So for a destination on the same local network, the frame goes straight to that host's MAC address. For anything else, such as a web server elsewhere on the internet, the frame goes to the MAC address of the **default gateway**, usually the local router, while the IP header still names the far-away destination. Hosts can also have more specific routes, but for most laptops and phones, "local or gateway" is the whole decision.

That leads to the key point of this post. As a packet crosses the internet, its source and destination IP addresses normally stay the same from end to end, but the frame around it is rebuilt on every link, with new MAC addresses each time. [RFC 1180 §5.2](https://www.rfc-editor.org/rfc/rfc1180.html#section-5.2) shows this with a router between two networks, noting that "the IP address and Ethernet addresses do not pair up in this way" once a router is involved.

```text
Laptop --link 1--> Router A --link 2--> Router B --link 3--> Server

IP source / destination:   laptop / server on every link (normally)
MAC source / destination:  new pair on each link
TTL:                       one lower after each router
```

"Normally", because network address translation (NAT) changes addresses on purpose; post 2 covers it.

## Seeing It: ping and traceroute

Two standard tools show the internet layer at work.

`ping` sends ICMP **Echo Request** messages and waits for **Echo Reply** messages, both defined in [RFC 792](https://www.rfc-editor.org/rfc/rfc792.html). [RFC 1122 §3.2.2.6](https://www.rfc-editor.org/rfc/rfc1122.html#page-42) says every host "MUST implement an ICMP Echo server function". Here is the shape of the output on macOS (addresses replaced with documentation addresses; the numbers will differ on every network):

```text
$ ping -c 2 example.com
PING example.com (192.0.2.10): 56 data bytes
64 bytes from 192.0.2.10: icmp_seq=0 ttl=59 time=7.658 ms
64 bytes from 192.0.2.10: icmp_seq=1 ttl=59 time=8.118 ms

--- example.com ping statistics ---
2 packets transmitted, 2 packets received, 0.0% packet loss
round-trip min/avg/max/stddev = 7.658/7.888/8.118/0.230 ms
```

The first line shows the address the name resolved to (post 3 explains how). Each reply line shows the size, the sender, a sequence number, the `ttl` left in the reply when it arrived, and the round-trip `time`. The `ttl` is the IPv4 TTL field from the reply's header.

`traceroute` uses the TTL deliberately. It sends packets with a TTL of 1, then 2, then 3, and so on. Each router that drops a packet because its TTL ran out sends back an ICMP **Time Exceeded** message, which reveals that router's address. RFC 1812 §5.3.1 says so directly: "ICMP Time Exceeded messages are required because the traceroute diagnostic tool depends on them."

```text
$ traceroute -n -m 3 example.com
traceroute: Warning: example.com has multiple addresses; using 192.0.2.10
traceroute to example.com (192.0.2.10), 3 hops max, 40 byte packets
 1  192.0.2.1  3.305 ms  2.486 ms  2.351 ms
 2  192.0.2.2  8.181 ms  3.551 ms  3.488 ms
 3  192.0.2.3  4.264 ms
    192.0.2.4  8.356 ms  3.871 ms
```

Each numbered line is one hop, usually tried three times. Hop 1 is typically the default gateway. When the three probes get answers from different routers, as on hop 3 here, each router is listed on its own line. `-n` prints addresses only; without it, traceroute also looks up a name for each router. The destination itself answers differently: because the packet reached it, it replies with a different ICMP message rather than Time Exceeded.

> [!WARNING]
> Both tools depend on ICMP, and firewalls often block it. No reply to `ping` does not prove a host is down, and a line of `* * *` in traceroute only means that router did not answer in time; it does not necessarily mean a fault.

## What to Take Away

```text
- The internet runs on TCP/IP's four layers; OSI is a reference model and the source of "layer 2" and "layer 3".
- Each layer usually adds its own header on the way down and removes it on the way up.
- IP addresses (on interfaces) get a packet across networks; MAC addresses get a frame across one link.
- IP addresses normally stay the same end to end; MAC addresses change at every router.
- TTL drops by at least one per router; traceroute uses that to list the hops.
```

To follow a whole request from the address bar to the page, try the free story [What happens when you enter a URL](https://quiz.cswithvarun.com/#/story/url-journey) on the quiz site. **Go deeper:** the story [From IP to Ethernet: ARP and local delivery](https://quiz.cswithvarun.com/#/story/arp-local-delivery) (part of a paid plan) steps through ARP and the local-or-gateway decision.

**Next in this series:** [*Networking 101: IP Addresses, Subnets and NAT*](/blog/2026/12/08/networking-101-ip-addresses-subnets-nat/), on how an address splits into network and host parts, which ranges are private, and how many devices share one public address.
