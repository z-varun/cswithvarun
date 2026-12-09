---
layout: post
title: "Threat Modeling 101: Data Flow Diagrams and Trust Boundaries"
date: 2026-12-09 05:58:00 +0530
tags: [Threat Modeling, Threat Modeling 101, Data Flow Diagrams, Trust Boundaries, Attack Surface]
description: "How to answer 'what are we working on?': the five elements of a data flow diagram, where trust boundaries really are, entry and exit points, how much detail to draw, and what to write next to each element."
excerpt: "How to answer 'what are we working on?': the five elements of a data flow diagram, where trust boundaries really are, entry and exit points, how much detail to draw, and what to write next to each element."
series: threat-modeling-101
---

*Previously in this series: [Threat Modeling 101: What Threat Modeling Is, and the Four Questions](/blog/2026/12/09/threat-modeling-101-the-four-questions/), which set out the four questions every threat model answers and walked a reset-password feature through them.*

The first of those questions is "What are we working on?" It sounds like the easy one, but every later step depends on the answer. A threat that nobody can see on the page is a threat nobody will look for.

The usual answer is a **data flow diagram** (DFD): a picture of where data goes, what handles it and where it rests. This post covers its elements, trust boundaries, entry and exit points and how much to draw, and ends with the reset-password feature as a DFD, ready for post 3.

## Model the System First

The [OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html) puts it plainly in "System Modeling": "Without understanding a system, one cannot truly understand what threats are most applicable to it; thus, this step provides a critical foundation for subsequent activities." Several ways of modeling a system exist, but "data flow diagrams (DFDs) are arguably the most common approach."

It adds: "DFDs visually model a system, its data flows, and interactions with external entities." The model should give "a clear view of trust boundaries, data flows, data stores, processes, and the external entities which may interact with the system. These often represent possible attack points". Microsoft's [Security Development Lifecycle](https://learn.microsoft.com/en-us/compliance/assurance/assurance-microsoft-security-development-lifecycle) asks for the same thing: "Create Data Flow Diagrams (DFDs) to visually represent key data flow interactions, data types, ports, and protocols used."

The OWASP [Threat Modeling Process](https://community.owasp.org/Threat_Modeling_Process) page: "The focus of the DFDs is on how data moves through the application and what happens to the data as it moves."

> [!NOTE]
> A data flow diagram is not a flowchart or a network diagram. A flowchart shows steps and decisions; a network diagram shows boxes and cables. A data flow diagram shows where data goes, what handles it and where it rests.

## Five Elements

Microsoft's training module on data flow diagrams defines [five elements](https://learn.microsoft.com/en-us/training/modules/tm-create-a-threat-model-using-foundational-data-flow-diagram-elements/1b-elements). The definitions below are its words and the shapes are the ones its unit pages give; the last column gives examples.

| Element | Definition | Usual shape | Examples |
| --- | --- | --- | --- |
| Process | "Task that receives, modifies, or redirects input to output" | Circle | A web service |
| Data store | "Permanent and temporary data storage" | Parallel lines | A cache or a database |
| External entity | "Task, entity, or data store outside of your direct control" | Square | Users, third-party APIs |
| Data flow | "Data movement between processes, data stores, and external entities" | Arrow | A request, a query, a file upload |
| Trust boundary | "Trust zone changes as data flows through the system" | Dotted line or box | The edge between the internet and your servers |

Two of these are easy to get wrong.

**Data stores don't act.** OWASP: "Data stores do not modify the data, they only store data." Microsoft's [data store unit](https://learn.microsoft.com/en-us/training/modules/tm-create-a-threat-model-using-foundational-data-flow-diagram-elements/3-data-store-the-storage-element) adds: "If you're establishing communication between two data stores, don't forget to add a process between them." Data never moves by itself. If data goes from one store to another, or from a user into a database, some process moves it, and that process belongs in the diagram, because it is where checks happen or are missing.

**External means "not under your control", not "outside the company".** Microsoft's [external entity unit](https://learn.microsoft.com/en-us/training/modules/tm-create-a-threat-model-using-foundational-data-flow-diagram-elements/4-external-entity-the-no-control-element) lists "Services created by other teams within your organization" among its examples, and says to use the element "When representing an entity that you can't directly modify." A service another team runs, a SaaS API and a user are all external entities: you can't change how they behave, so you can't assume it.

## Trust Boundaries

OWASP's process page: "The privilege boundary (or trust boundary) shape is used to represent the change of trust levels as the data flows through the application. Boundaries show any location where the level of trust changes."

Microsoft's [trust boundary unit](https://learn.microsoft.com/en-us/training/modules/tm-create-a-threat-model-using-foundational-data-flow-diagram-elements/6-trust-boundary-the-trust-zone-change-element) gives three examples: "Firewalls", "Connections to third-party services" and "Parts of your system only available to administrators". It also says why they matter: "Areas with changing trust zones are the most targeted by attackers and should be carefully designed."

In a typical web application, boundaries sit between the browser and the server, between the application and a third-party API, between the application and its database when they run under different accounts, and between ordinary user features and admin-only ones.

A trust boundary is anywhere the level of trust changes. A network edge is one, but so is the line between a normal user's request and an admin-only function on the same server. Being inside the same network doesn't make two components equally trusted either. Draw the boundary where the rights change, not where the cables end.

Cloud services add a boundary of their own: the provider runs part of the system, and you run the rest. The AWS Cloud Security 101 post on [the shared responsibility model](/blog/2026/12/08/aws-security-101-shared-responsibility-model/) shows where that line falls; in a DFD, the provider's side is an external entity behind a trust boundary.

## Entry Points, Exit Points and the Attack Surface

Every flow that crosses a boundary enters or leaves the system somewhere. OWASP's process page: "Entry points define the interfaces through which potential attackers can interact with the application or supply it with data." And: "Entry points show where data enters the system (i.e. input fields, methods) and exit points are where it leaves the system (i.e. dynamic output, methods), respectively. Entry and exit points define a trust boundary".

Exit points are easy to overlook. The same page notes that "cross-site-scripting vulnerabilities and information disclosure vulnerabilities both require an exit point for the attack to complete." A page that echoes input back, an error message, and an API response that says more than it should are all exit points.

Together, entry and exit points make up the **attack surface**. The OWASP [Attack Surface Analysis Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Attack_Surface_Analysis_Cheat_Sheet.html) defines it as "the sum of all paths for data/commands into and out of the application, and the code that protects these paths". It also says where to look first: "Focus on remote entry points – interfaces with outside systems and to the Internet – and especially where the system allows anonymous, public access."

On a diagram, these are the arrows that cross a trust boundary. Each one is a place for post 3 to ask what could go wrong.

## How Much Detail

OWASP's process page: "DFDs are hierarchical in structure, so they can be used to decompose the application into subsystems and lower-level subsystems. The high-level DFD will allow us to clarify the scope of the application being modeled." The cheat sheet gives the same advice: "For complex systems, use a high-level overview alongside more detailed diagrams of individual components."

Microsoft's [process unit](https://learn.microsoft.com/en-us/training/modules/tm-create-a-threat-model-using-foundational-data-flow-diagram-elements/2-process-the-task-element) calls this a **stub**: one process on the high-level diagram gets its own, more detailed diagram, mapped back to the high-level one, so a reader can zoom in on that process when needed. The [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/) warns against the opposite habit in its anti-pattern "Perfect Representation": "It is better to create multiple threat modeling representations because there is no single ideal view, and additional representations may illuminate different problems."

Draw at the level where the team can ask useful questions. Add a detailed diagram for the part that handles the most sensitive data, not for everything.

## Write Context Next to Each Element

Microsoft's units list questions to answer for each element. For a process: "Does this process need kernel, local, or administration-level permissions to run?" and "Can this process accept input from everyone, local accounts, or just administrators?" For a [data flow](https://learn.microsoft.com/en-us/training/modules/tm-create-a-threat-model-using-foundational-data-flow-diagram-elements/5-data-flow-the-data-in-transit-element): "Is the data flow passing a session token, SQL string, or user credentials?" For a data store: "Is data encrypted?"

Label each flow with what it carries and how. "Session cookie over HTTPS" gives post 3 something to ask about; a bare arrow doesn't. Note who runs each process, what rights it has and who can reach it.

The diagram has to keep up with the system. The OWASP cheat sheet: "Create them using a diagramming tool or a whiteboard, and save them in a form the team can update."

## The Reset-Password Feature as a Diagram

Post 1 described a small web app with a "reset password by email" feature: a browser, the web app, a user database, and an email-sending service run by another company. Here it is as a DFD. In this text diagram, `[ ]` is an external entity, `( )` a process, `===` lines a data store, arrows are data flows, and the dotted `:` columns are trust boundaries.

```text
 INTERNET       :     THE WEB APP      : EMAIL COMPANY
                :                      :
 [ User:    ]   :                      :
 [ browser  ]-1-:->( Reset   )---3-----:-->[ Email   ]
 [ and      ]<5-:--( service )         :   [ service ]
 [ mailbox  ]   :     |   ^            :        |
      ^         :   2 |   | 2          :        |
      |         :     v   |            :        |
      |         :  ============        :        |
      |         :    Users DB          :        |
      |         :  ============        :        |
      |        TB-1                   TB-2      |
      |                                         |
      +------------------4----------------------+
```

The labels that go next to each flow:

| Flow | From, to | What it carries, and how |
| --- | --- | --- |
| 1 | User to reset service | The email address on the reset form; later, the token from the link and the new password. HTTPS. |
| 2 | Reset service and users DB | Account lookup by email address; the reset token and when it expires; the new password hash. A database connection. |
| 3 | Reset service to email service | The recipient's address and the reset link. An HTTPS API call, authenticated with an API key. |
| 4 | Email service to user | The reset email, carried by mail systems outside the team's control. |
| 5 | Reset service to user | The pages shown after each step, such as "check your email". |

Two boundaries stand out. **TB-1** separates anyone on the internet from the reset service: flows 1 and 5 cross it, so the form is an entry point and the pages are exit points. **TB-2** separates the service from the email company: flow 3 hands the reset link to a system the team doesn't run, and flow 4 is entirely outside its control.

The diagram already points at post 1's threats: flow 5 is the exit point where a page could reveal whether an email address has an account, and flow 2 is where a token's expiry is stored, or isn't.

## Try It: Find the Listeners on Your Machine

On a single machine, an entry point from the network is a program listening on a port. The Networking 101 post on [TCP, UDP and ports](/blog/2026/12/08/networking-101-tcp-udp-ports/) explains ports and the connections made to them; this shows which ones would cross a trust boundary.

On macOS, `lsof` lists them. This version keeps only the address column, so it shows no process or user names:

```bash
lsof -iTCP -sTCP:LISTEN -nP \
  | awk 'NR > 1 {print $9}' | sort -u | head -n 5
```

`-iTCP -sTCP:LISTEN` selects TCP sockets in the listening state, and `-n` and `-P` print addresses and port numbers as numbers instead of names. Run on one Mac, it printed five lines of this shape (the port numbers are replaced with `<port>` here):

```text
[::1]:<port>
*:<port>
*:<port>
*:<port>
127.0.0.1:<port>
```

The values differ on every machine. What matters is the address in front of the port. `127.0.0.1:<port>` and `[::1]:<port>` mean only programs on the same machine can connect. `*:<port>` means the program accepts connections on every network interface, so it is an entry point from the network, and in a diagram its flow crosses a trust boundary. That isn't a problem by itself (a web server has to accept connections), but it belongs on the diagram, labeled with who is meant to reach it. Without `sudo`, `lsof` can examine only the processes it has permission to, which usually means your own.

On Linux, `ss -ltn` gives a similar list: `-l` for listening sockets, `-t` for TCP and `-n` to show port numbers instead of service names.

## What to Take Away

- A data flow diagram shows where data goes, what handles it and where it rests: processes, data stores, external entities, data flows and trust boundaries.
- Data never moves by itself: put a process between any two stores, and between a user and a store.
- External means outside your control, including another team's service.
- A trust boundary is anywhere the level of trust changes, not just the network edge. Flows that cross one are the entry and exit points that make up the attack surface.
- Draw a high-level diagram, add detail where the most sensitive data is, and label every flow with what it carries and how.

**Go deeper** (part of a paid plan): the [Secure software development](https://quiz.cswithvarun.com/#/cyber-security/secure-development) topic has practice questions on threat modeling, and the story [A request through a reverse proxy](https://quiz.cswithvarun.com/#/story/reverse-proxy-request) follows a request from the internet through a proxy to the server behind it.

**Next in this series:** [*Threat Modeling 101: Finding Threats With STRIDE*](/blog/2026/12/09/threat-modeling-101-stride/), on walking this diagram element by element to answer "What can go wrong?"
