---
layout: post
title: "Containers and Docker Security 101: Building Safer Images"
date: 2026-12-09 05:42:00 +0530
tags: [Containers, Docker, Containers and Docker Security 101, Container Images, Secrets Management]
description: "Why every package in an image is something to patch, how a trusted and small base image, a multi-stage build and a non-root USER cut that down, why a secret deleted in a later layer is still in the image, and how tags and digests decide which image you actually get."
excerpt: "Why every package in an image is something to patch, how a trusted and small base image, a multi-stage build and a non-root USER cut that down, why a secret deleted in a later layer is still in the image, and how tags and digests decide which image you actually get."
series: container-security-101
---

*Previously in this series: [Containers and Docker Security 101: What a Container Really Is](/blog/2026/12/09/container-security-101-what-a-container-is/), which showed that a container is an ordinary Linux process with a narrowed view of the system, started from an image made of stacked file layers.*

Those layers are where most container security work starts. Whatever goes into an image ships with every container started from it: its packages and their flaws, the user it runs as, and any file someone copied in by mistake.

This post covers what to put in an image, what to leave out, and how to make sure the image you run is the one you meant. Running it with fewer privileges is the next post's subject.

## An Image Is a Snapshot That Ages

NIST's container security guide, [SP 800-190 §3.1.1](https://doi.org/10.6028/NIST.SP.800-190), describes the problem: "Because images are effectively static archive files that include all the components used to run a given app, components within an image may be missing critical security updates or are otherwise outdated."

An image doesn't update itself. A library that was current on the day of the build stays in the image, at that version, until someone builds a new one. Docker's [Dockerfile best practices](https://docs.docker.com/build/building/best-practices/) say the same: "Docker images are immutable. Building an image is taking a snapshot of that image at that moment." The same page recommends rebuilding images regularly with updated dependencies.

That changes where a fix goes. SP 800-190 §3.1.1 again: "with containers these updates must be made upstream in the images themselves, which are then redeployed."

A fix belongs in the Dockerfile or the base image. Rebuild, then replace the containers. A package installed into a running container disappears with it, and the next container started from the old image has the old flaw again.

## Start From Less: Trusted, Small Base Images

Every package in an image is something that may need a patch, and a tool an intruder could use. SP 800-190 §4.1.2 recommends "Use of base layers from trusted sources only, frequent updates of base layers, and selection of base layers from minimalistic technologies ... to reduce attack surface areas."

Docker's best practices put it in one line: "When choosing an image, ensure it's built from a trusted source and keep it small." They also give a plain example of what to leave out: "you don't need to include a text editor in a database image."

The furthest step is Docker's reserved `scratch` base, which starts the image with no files at all. Docker's [base images](https://docs.docker.com/build/building/base-images/) page: "The scratch image is typically used to create minimal images containing only just what an application needs." Images described as **distroless** follow the same idea.

Remote access tools are a separate case. SP 800-190 §4.1.2: "SSH and other remote administration tools designed to provide remote shells to hosts should never be enabled within containers." A container is meant to be replaced, not logged into and changed.

> [!NOTE]
> A small image is not automatically a safe one. Fewer packages mean fewer things to patch and fewer tools for an intruder, but a small image with an old, vulnerable library is still vulnerable. Size and freshness are two separate checks.

## Multi-Stage Builds: Leave the Toolchain Behind

Building an app needs compilers, package managers, source code and caches. Running it usually needs none of them. A **multi-stage build** keeps the two apart in one Dockerfile. Docker's [multi-stage builds](https://docs.docker.com/build/building/multi-stage/) page: "You can selectively copy artifacts from one stage to another, leaving behind everything you don't want in the final image."

The shape, with placeholders where a real project names its own images and build command:

```dockerfile
# Stage 1: the build (compiler, sources, caches)
FROM <build-image> AS build
WORKDIR /src
COPY . .
RUN <build command that writes /out/app>

# Stage 2: what ships (the built program only)
FROM <small-runtime-image>
COPY --from=build /out/app /app/app
USER 10001:10001
ENTRYPOINT ["/app/app"]
```

Only the last stage becomes the image. The compiler, the source and anything the build downloaded stay in the build stage. Docker's best practices: "Multi-stage builds let you reduce the size of your final image, by creating a cleaner separation between the building of your image and the final output."

## Set a Non-Root User in the Image

Docker's [`docker run` reference](https://docs.docker.com/engine/containers/run/): "The default user within a container is root (uid = 0)." SP 800-190 §3.1.2 lists this as a configuration defect: "an image may not be configured with a specific user account to “run as” and thus run with greater privileges than needed." Its countermeasure in §4.1.2: "images should be configured to run as non-privileged users."

Docker's best practices: "If a service can run without privileges, use USER to change to a non-root user." They also suggest an explicit UID and GID, because a user created in the Dockerfile without one may get a different number after a rebuild. That is why the example above uses `USER 10001:10001`.

What `USER` sets is a default. The OCI image configuration ([config.md](https://github.com/opencontainers/image-spec/blob/main/config.md)), which defines the image's `User` field, says: "This acts as a default value to use when the value is not specified when creating a container." The `docker run` reference: "When starting a container, you can override the USER instruction by passing the -u option." The Try It section below shows both.

So `USER` makes the safe choice the normal one, and the next post covers enforcing it when the container runs.

## Secrets Don't Belong in Layers

Passwords, API keys and private keys copied into an image travel with it. SP 800-190 §3.1.4: "anyone with access to the image can easily parse it to learn these secrets." Its countermeasure, §4.1.4: "Secrets should be stored outside of images and provided dynamically at runtime as needed."

Deleting the file in a later step doesn't remove it. Instructions such as `COPY` and `RUN` each add a layer on top of the ones before, and a layer records changes rather than rewriting the layers below it. The OCI image specification's [layer.md](https://github.com/opencontainers/image-spec/blob/main/layer.md) describes how a removal is stored: as a **whiteout** file, where "the basename of the entry is prefixed with `.wh.`". The whiteout hides the file in the container's merged view of the layers. The earlier layer, with the file in it, still ships with the image.

Every layer ships with the image. A file removed in a later layer is hidden, not deleted, and anyone who pulls the image can read the earlier layer.

Build arguments and environment variables don't help either. Docker's [build secrets](https://docs.docker.com/build/building/secrets/) page: "Build arguments and environment variables are inappropriate for passing secrets to your build, because they persist in the final image." It recommends **secret mounts** instead (`docker build --secret` with `RUN --mount=type=secret`). A secret mount, on the same page, "makes it temporarily available inside the build container, for the duration of the build instruction."

One more file keeps things out of the image: `.dockerignore`. It lists files the build should never see, such as a local `.env` file, so a broad `COPY . .` can't pick them up.

At run time, secrets come from the platform, not the image. In Kubernetes that is a Secret object given to the Pod.

## Tags Move, Digests Don't

An image name such as `app:2.4` ends in a **tag**, and a tag is a label, not a fixed version. The OCI [Distribution Specification](https://github.com/opencontainers/distribution-spec/blob/main/spec.md) defines a tag as "a custom, human-readable pointer to a manifest. A manifest digest may have zero, one, or many tags referencing it."

Docker's best practices: "Image tags are mutable, meaning a publisher can update a tag to point to a new image." A deployment that names a tag can run different code tomorrow without any change on its side.

The same goes for `latest`. It is just a tag name. It points wherever the publisher last pointed it, which may not be the newest image or the one you tested. SP 800-190 §4.2.2: "because this tag is only a label attached to the image and not a guarantee of freshness, organizations should be cautious to not overly trust it."

A **digest** (usually `sha256:` followed by 64 hexadecimal digits) names content instead. The OCI [descriptor](https://github.com/opencontainers/image-spec/blob/main/descriptor.md) specification: "It uniquely identifies content by taking a collision-resistant hash of the bytes." A reference by digest names one exact manifest, and so one exact image (see Cryptography 101, [Hash Functions](/blog/2026/12/08/cryptography-101-hash-functions/)). Docker's best practices: "By pinning your images to a digest, you're guaranteed to always use the same image version, even if a publisher replaces the tag with a new image."

Pinning has a cost, which the same page names: "you're opting out of automated security fixes". A pinned image never picks up a patched base on its own, so pinning needs a process that updates the digest on purpose, and that brings the first section back: rebuild and redeploy.

| Reference | Points to | Can change without you |
| --- | --- | --- |
| `app:2.4` (tag) | Whatever the publisher last tagged | Yes |
| `app:latest` | The same: `latest` is a tag | Yes |
| `app@sha256:…` (digest) | One exact manifest | No |

Post 4 builds image signing on these digests.

## Try It: A Deleted File That Isn't Gone

These examples were run with Docker Desktop on macOS, where containers run inside a Linux virtual machine; any Docker setup behaves the same. IDs, sizes and times will differ on your machine, so they're left out or noted below.

In an empty folder, put an obviously fake value in `token.txt`:

```bash
printf 'demo-not-a-real-token\n' > token.txt
```

and this `Dockerfile`:

```dockerfile
FROM alpine:latest
COPY token.txt /app/token.txt
RUN rm /app/token.txt
```

Build it. Docker pulls the base image if it isn't already there; the build output then shows one step for each instruction (trimmed here):

```text
$ docker build -t c101-p2-layers .
...
#6 [2/3] COPY token.txt /app/token.txt
#6 DONE 0.1s

#7 [3/3] RUN rm /app/token.txt
#7 DONE 0.3s
...
#8 naming to docker.io/library/c101-p2-layers:latest done
```

Inside a container, the file looks gone. `ls -A` prints nothing:

```text
$ docker run --rm --network none c101-p2-layers ls -A /app
$
```

The image history tells a different story. Newest first, the `COPY` and the `rm` are separate layers (the two bottom lines come from the Alpine base image and depend on the release you pulled):

{% raw %}
```text
$ docker image history --format '{{.CreatedBy}}' \
    c101-p2-layers
RUN /bin/sh -c rm /app/token.txt # buildkit
COPY token.txt /app/token.txt # buildkit
CMD ["/bin/sh"]
ADD alpine-minirootfs-3.24.4-aarch64.tar.gz …
```
{% endraw %}

Export the image and list what each layer holds under `app/`. In this export, `manifest.json` lists the config first, then the layers, oldest first:

```bash
docker save c101-p2-layers -o img.tar
mkdir img && tar -xf img.tar -C img
ls img
n=0
for l in $(grep -o 'blobs/sha256/[0-9a-f]*' \
    img/manifest.json | tail -n +2); do
  n=$((n+1)); echo "layer $n:"
  tar -tf "img/$l" | grep '^app/'
done
```

```text
blobs
index.json
manifest.json
oci-layout
layer 1:
layer 2:
app/
app/token.txt
layer 3:
app/
app/.wh.token.txt
```

`index.json`, `oci-layout` and `blobs/sha256/` are the OCI image layout. Layer 2 still holds `app/token.txt`; layer 3 holds only the whiteout, `app/.wh.token.txt`. Reading the file back from layer 2 takes one command:

```text
$ l=$(grep -o 'blobs/sha256/[0-9a-f]*' \
    img/manifest.json | sed -n 3p)
$ tar -xOf "img/$l" app/token.txt
demo-not-a-real-token
```

Anyone who can pull the image can do the same.

Now `USER` as a default. A second `Dockerfile`, in its own folder:

```dockerfile
FROM alpine:latest
USER 10001:10001
```

Built as `c101-p2-user`, it runs as that user unless the person starting it says otherwise:

```text
$ docker run --rm --network none c101-p2-user id
uid=10001 gid=10001 groups=10001
$ docker run --rm --network none --user 0 c101-p2-user id
uid=0(root) gid=0(root) groups=0(root),0(root),1(bin),2(daemon),3(sys),4(adm),6(disk),10(wheel),11(floppy),20(dialout),26(tape),27(video)
```

Finally, a tag moving. Point the tag `c101-p2-demo:1` at one image, then at another, and compare the image ID it names:

{% raw %}
```bash
docker tag alpine:latest c101-p2-demo:1
a=$(docker image inspect -f '{{.Id}}' c101-p2-demo:1)
docker tag c101-p2-layers c101-p2-demo:1
b=$(docker image inspect -f '{{.Id}}' c101-p2-demo:1)
[ "$a" = "$b" ] && echo unchanged || echo changed
```
{% endraw %}

```text
changed
```

Same name, different image. A registry tag can be moved the same way by whoever can push to it.

To clean up, remove the demo images and the export:

```bash
docker image rm c101-p2-layers c101-p2-user \
  c101-p2-demo:1
rm -rf img img.tar
```

> [!WARNING]
> `demo-not-a-real-token` is a made-up value for this demonstration only. Never build a real secret into an image to test this: once an image with it has been pushed, assume the secret is exposed and replace it.

## What to Take Away

- An image is a snapshot. Fixes go into the Dockerfile or base image, then you rebuild and redeploy.
- Start from a trusted, small base and leave out what the app doesn't need, but small doesn't mean patched.
- A multi-stage build ships the program without the compiler, sources and caches that built it.
- `USER` with an explicit UID makes non-root the default; it can still be overridden when the container starts.
- A file deleted in a later layer is only hidden by a whiteout. Keep secrets out of every layer: use secret mounts at build time and the platform's secrets at run time.
- Tags can move, including `latest`. A digest names exact content; pinning one needs a process to update it.

The free [Supply chain hardening](https://quiz.cswithvarun.com/#/blog/supply-chain-hardening) quiz practices signing, digests and SBOMs, from the post [Software Supply Chain Hardening: SLSA Provenance, Signed Artifacts, and Useful SBOMs](/blog/2026/12/02/software-supply-chain-slsa-sboms-and-provenance/). **Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has practice questions on minimal images, digest pinning, non-root containers and secrets left in layers.

**Next in this series:** [*Containers and Docker Security 101: Running Containers With Least Privilege*](/blog/2026/12/09/container-security-101-least-privilege/), on the run-time side: a non-root user, dropped capabilities, read-only filesystems and resource limits, and the flags that give them back.
