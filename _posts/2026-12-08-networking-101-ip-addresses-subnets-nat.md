---
layout: post
title: "Networking 101: IP Addresses, Subnets and NAT"
date: 2026-12-08 09:10:00 +0530
tags: [Networking, Networking 101, IP Addressing, NAT, IPv6]
description: "How an IPv4 address splits into a network part and a host part, how to read a prefix such as /24, which address ranges are private, and how NAT lets many devices share one public address. Plus a first look at IPv6."
excerpt: "How an IPv4 address splits into a network part and a host part, how to read a prefix such as /24, which address ranges are private, and how NAT lets many devices share one public address. Plus a first look at IPv6."
series: networking-101
---

*Previously in this series: [Networking 101: How Data Moves: Layers, Packets and Addresses](/blog/2026/12/08/networking-101-how-data-moves/), which followed a packet through the layers and showed how a host decides whether a destination is local or must go through the gateway.*

That decision depends on something the first post only mentioned: the subnet mask. This post looks inside an IPv4 address, shows how a prefix such as `/24` splits it into a network part and a host part, and explains why so many networks use the same few private ranges.

It then covers NAT, the trick that lets a whole household or office share one public address, and ends with a short look at IPv6, which was designed so that trick isn't needed.

## An IPv4 Address Is 32 Bits

An IPv4 address is a 32-bit number. [RFC 791 §2.3](https://www.rfc-editor.org/rfc/rfc791.html#section-2.3) puts it simply: "Addresses are fixed length of four octets (32 bits)." People write it as four decimal numbers from 0 to 255, separated by dots, the "dotted-decimal" form that [RFC 3986 §3.2.2](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.2) uses for addresses in URLs. Each number is one octet, eight bits.

Converting one address to binary shows all 32 bits:

```text
192      .0        .2        .25
11000000  00000000  00000010  00011001
```

Everything else in this post is about which of those bits name the network and which name a host on it.

## Network Part and Host Part: Prefixes and Masks

An address on its own does not say where the network part ends. That comes from the **prefix length**, written after a slash in CIDR notation. [RFC 4632 §3.1](https://www.rfc-editor.org/rfc/rfc4632.html#section-3.1) defines it as the address "followed by a decimal value between 0 and 32 that describes the number of significant bits"; its own example is `192.168.99.0/24`.

So in `192.0.2.25/24`, the first 24 bits are the network part and the last 8 bits are the host part. The same information can be written as a **subnet mask**: 24 one-bits followed by 8 zero-bits, which is `255.255.255.0`.

```text
Address  192.0.2.25      11000000 00000000 00000010 00011001
Mask     255.255.255.0   11111111 11111111 11111111 00000000
Network  192.0.2.0       11000000 00000000 00000010 00000000
```

The mask is configured alongside the address; it is not part of the address itself. [RFC 1122 §3.2.1.3](https://www.rfc-editor.org/rfc/rfc1122.html#page-29) describes "an address mask" associated with each of a host's local IP addresses. The same address with a different mask describes a different network.

Older material describes networks as Class A, B or C, where the first bits of the address fixed the size of the network. That system is history: RFC 4632 §3 describes CIDR as the solution introduced to "deprecate the Class A/B/C network address assignment system" in favor of classless blocks, and prefixes of any length are used instead. The terms still turn up, so it helps to recognize them.

Within a subnet, two host values are special. In `192.0.2.0/24`:

- **192.0.2.0**, with all host bits zero, names the subnet itself.
- **192.0.2.255**, with all host bits one, is its broadcast address ([RFC 1812 §4.2.2.11](https://www.rfc-editor.org/rfc/rfc1812.html#section-4.2.2.11), "Directed Broadcast").
- That leaves 192.0.2.1 to 192.0.2.254: **254 usable host addresses**.

A `/26` has 6 host bits, so 64 addresses and 62 usable hosts. One exception: on a point-to-point link between exactly two devices, a `/31` has only two addresses, and [RFC 3021 §2.1](https://www.rfc-editor.org/rfc/rfc3021.html#section-2.1) allows both to be used as host addresses, with no subnet or broadcast address.

Now the local-or-gateway decision from post 1 can be done with numbers. A host at `192.0.2.25/24` sending to `192.0.2.200` applies its mask to both: each gives `192.0.2.0`, so the destination is local and gets the frame directly. With a `/26` mask, the same two addresses fall into `192.0.2.0` and `192.0.2.192`, different subnets, so the packet goes to the gateway.

## Private and Special Addresses

Some ranges are set aside for private use. [RFC 1918 §3](https://www.rfc-editor.org/rfc/rfc1918.html#section-3) reserves three blocks:

- `10.0.0.0/8`
- `172.16.0.0/12`
- `192.168.0.0/16`

Any network may use them without asking anyone, which is why so many networks pick the same numbers. Because of that, they are not routed on the public internet; RFC 1918 says packets with these addresses should not be forwarded across links between organizations. "192.168.x.x" often shows up at home, but it does not mean "home network": companies, cloud networks and labs use all three ranges.

Other reserved blocks are listed in IANA's [IPv4 Special-Purpose Address Registry](https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry.xhtml). A few that beginners meet:

- `127.0.0.0/8`, loopback: traffic to it never leaves the machine (`127.0.0.1` is "this computer").
- `169.254.0.0/16`, link-local: often what a device gives itself when it can't get an address from the network.
- `192.0.2.0/24`, documentation ([RFC 5737 §3](https://www.rfc-editor.org/rfc/rfc5737.html#section-3)): reserved for examples, which is why this series uses it.
- `100.64.0.0/10`, shared address space ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598.html)), covered under NAT below.

> [!IMPORTANT]
> A private address can't be reached directly from the internet because it isn't routed there, but that isn't protection; a firewall provides that. RFC 1918 itself says, in §6, "Security issues are not addressed in this memo."

## NAT: Many Devices, One Public Address

If private addresses aren't routed on the internet, how does a laptop at `192.168.1.20` load a web page? Its router performs **network address translation**.

Strictly, what a home router does is **NAPT**, network address and port translation. [RFC 2663 §4.1.2](https://www.rfc-editor.org/rfc/rfc2663.html#section-4.1.2) explains that "NAPT allows a set of hosts to share a single external address." The router rewrites each outgoing packet's private source address and port to its own public address and a port it picks, and records the mapping ([RFC 3022 §2.2](https://www.rfc-editor.org/rfc/rfc3022.html#section-2.2)). Plain "Basic NAT" (§2.1) translates addresses only, one-for-one. Everyone calls both "NAT".

```text
Inside                       Router's table                        Outside
192.168.1.20:51000  --->  192.168.1.20:51000 <-> 203.0.113.7:40001  ---> server
192.168.1.21:51000  --->  192.168.1.21:51000 <-> 203.0.113.7:40002  ---> server
```

(`203.0.113.0/24` is another documentation range.) When a reply comes back to `203.0.113.7:40002`, the router looks up the mapping and rewrites the destination back to `192.168.1.21:51000`. A packet that arrives from outside with no matching mapping has nowhere to go. Ports are the subject of post 4.

That side effect is often mistaken for security. [RFC 4864 §4.2](https://www.rfc-editor.org/rfc/rfc4864.html#section-4.2) is clear: "IPv4 NAT was not developed as a security mechanism." Its §2.2 adds that the protection people attribute to NAT "would also be available from a basic firewall".

Many internet providers now run NAT themselves as well, called **carrier-grade NAT**, so many customers share the provider's public addresses. RFC 6598 set aside `100.64.0.0/10` for the link between a customer's router and the provider's NAT, so a router showing an outside address that starts with `100.64` to `100.127` is usually behind one. Providers may number that link in other ways, though, and the provider's public side still uses ordinary public addresses.

## IPv6 in One Section

IPv4's 32 bits allow about 4.3 billion addresses, which is not enough, and that shortage is the main reason NAT spread. **IPv6** addresses are 128 bits, written as eight groups of four hexadecimal digits separated by colons ([RFC 4291 §2.2](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.2)). Two shortcuts make them readable:

- Leading zeros in a group can be dropped: `0db8` becomes `db8`.
- One run of all-zero groups can be replaced with `::`. "The '::' can only appear once in an address", or it would be ambiguous.

```text
Full:        2001:0db8:0000:0000:0000:0000:0000:0001
Compressed:  2001:db8::1
```

[RFC 5952 §4](https://www.rfc-editor.org/rfc/rfc5952.html#section-4) recommends one standard written form: lowercase, leading zeros dropped, and `::` used to shorten as much as possible. (`2001:db8::/32` is IPv6's documentation prefix.)

With that many addresses, every device can have a globally routable address, and NAT is not needed. IPv6 doesn't require NAT, and the protection people expect from NAT comes from a stateful firewall instead ([RFC 4864](https://www.rfc-editor.org/rfc/rfc4864.html), abstract and §4.2).

## Try It: Read Your Own Address

On macOS, `ifconfig en0` shows the Wi-Fi interface on most Macs. The line that matters has this shape (address replaced with a documentation address):

```text
	inet 192.0.2.25 netmask 0xffffff00 broadcast 192.0.2.255
```

The mask is printed in hexadecimal: `0xffffff00` is `ff.ff.ff.00`, which is `255.255.255.0`, a `/24`. On Linux, `ip -4 addr show` prints a line starting `inet` with the prefix written straight after the address, such as `/24`.

From either one, work out the network address and broadcast address for your own network, and how many hosts it can hold. The answer for a `/24` should be 254.

## What to Take Away

```text
- An IPv4 address is 32 bits; the prefix (/24) or mask says where the network part ends.
- The mask is configured with the address, not part of it.
- All-zero and all-one host parts are reserved, except on /31 point-to-point links.
- Private ranges aren't routed on the internet; that is not security.
- Home routers do NAPT: many private address:port pairs share one public address.
- IPv6 has 128-bit addresses, :: compresses one run of zeros, and it doesn't need NAT.
```

The free story [What happens when you enter a URL](https://quiz.cswithvarun.com/#/story/url-journey) shows where addressing fits in a whole request. **Go deeper** (part of a paid plan): the story [A packet through NAT](https://quiz.cswithvarun.com/#/story/nat-translation) follows one packet through the translation table, [Joining a network: a DHCP lease](https://quiz.cswithvarun.com/#/story/dhcp-lease) shows how a laptop gets its address and mask in the first place, and the [Network security](https://quiz.cswithvarun.com/#/cyber-security/network-security) topic has practice questions.

**Next in this series:** [*Networking 101: DNS, From a Name to an Address*](/blog/2026/12/08/networking-101-dns-from-name-to-address/), on how a name such as example.com becomes the address that `ping` printed in post 1.
