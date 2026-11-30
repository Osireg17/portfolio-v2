---
title: Blob Storage and File Uploads
description: How object stores hold large files, the internal design (front-end servers, manager node, data nodes, chunks), replication and erasure coding, and uploading files with presigned URLs, multipart uploads and block-level dedup.
sidebar:
  order: 9
---

:::note[Key points]
- A **blob (object) store** holds large unstructured files (images, video, backups) in a flat namespace of account → container (bucket) → blob. S3, GCS, Azure Blob.
- Store **files in blob storage, metadata in a database**. Serve popular public blobs through a CDN.
- Internally: front-end servers, a **manager (metadata) node**, and **data nodes** holding replicated **chunks**.
- Durability from replication (sync within a cluster, async across regions) or **erasure coding**, plus checksums and scrubbing.
- Deletes are logical first, then **garbage collected**.
- Uploads: **presigned URLs** let clients upload straight to storage; **multipart/resumable** uploads handle large files and bad networks; **chunking + hashes** enable dedup and delta sync (Dropbox).
:::

## What is it

A **blob (object) store** holds large unstructured files such as images, video and backups in a flat namespace of account → container (bucket) → blob. Examples are S3, Google Cloud Storage and Azure Blob. The standard pattern is **files in blob storage, metadata in a database**, with popular public files served through a CDN.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/blob-namespace-diagram.html" title="The blob store namespace: account, container, blob" loading="lazy"></iframe>

## How does it work

The sections below cover what a blob store is for, requirements and estimates, the internal design (front-end servers, manager node, data nodes and chunks), design considerations (replication, erasure coding, integrity, tiers) and how real systems handle uploads (presigned URLs, multipart uploads, chunking and dedup).

## 1. What a blob store is for

- Large, unstructured, mostly write-once-read-many data: photos, audio, video, backups, logs, ML datasets.
- Flat structure (prefixes can look like folders). Optional WORM/retention policies for compliance; versioning keeps prior versions.
- Netflix uses S3, YouTube Google Cloud Storage, Facebook Tectonic. YouTube needs petabytes a day, in several resolutions, replicated across regions.

## 2. Requirements

- **Functional:** create/list/delete containers; put, get, delete and list blobs; a unique URL per blob; retention periods.
- **Non-functional:** availability, **durability** (survives failures; S3 claims eleven nines), scalability to billions of objects, high throughput, reliability, and defined consistency (S3 now gives strong read-after-write).

:::note[Availability vs durability]
The bytes may be safe (durable) while metadata or routing is temporarily down (unavailable).
:::

**Estimation example (YouTube-like)**

- 250,000 uploads a day at 50 MB = **about 12.5 TB a day** for one copy in one resolution, before replicas and transcodes.
- Outbound bandwidth dominates because reads far outnumber writes.

The two formulas to reach for:

$$\text{Total storage per day} = N_{\text{videos per day}} \times (S_{\text{per video}} + S_{\text{per thumbnail}})$$

$$\text{Total bandwidth} = \frac{N_{\text{active users per day}} \times N_{\text{requests per user per day}} \times \text{data per request}}{\text{seconds in a day}}$$

## 3. Design of a blob store

Start from the simplest picture: clients talk to a front-end server, which reads and writes storage disks.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/blob-basic-diagram.html" title="The simplest blob store: front-end server and storage disks" loading="lazy"></iframe>

**API:** createContainer(name), putBlob(containerPath, blobName, data), getBlob(blobPath), deleteBlob(blobPath), listBlobs(containerPath), listContainers(accountId).

**Components**

- Rate limiter and load balancer in front.
- **Front-end servers:** authenticate, route to data nodes using metadata.
- **Manager node:** owns metadata (paths, chunk locations, replicas, access rights), plans replication, monitors data nodes by heartbeat. Must itself be replicated.
- **Data nodes:** store fixed-size **chunks**, each replicated on several nodes.
- **Metadata store:** a distributed (often NoSQL) database for account, container and blob metadata.
- Monitoring and administrators for disk failures and capacity.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/blob-architecture-diagram.html" title="Blob store architecture: front-end servers, manager node, metadata and data nodes" loading="lazy"></iframe>

| Operation | Flow |
| --- | --- |
| Write | Client → LB → front-end → manager allocates chunks and chooses data nodes → chunks written and replicated → metadata updated → blob URL returned |
| Read | Manager checks access and returns chunk locations → client reads chunks from data nodes (often in parallel) → metadata cached client-side |
| Delete | Mark deleted in metadata (instantly invisible) → garbage collector reclaims chunks later |

- **Concurrency:** conflicting uploads of the same name are serialised with version numbers. Stale client metadata (after chunks move) is caught by versioned metadata.

## 4. Design considerations

- **Chunk size:** small chunks mean more metadata; large chunks waste space and make retries and rebalancing expensive. Dropbox uses up to 4 MB blocks.
- **Partitioning:** route by account, container and blob ID, but hash or split ranges so one busy account does not create a hot partition. A partition map lives with the manager and is cached on front-ends.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/blob-partition-listing-diagram.html" title="Partitioning by blob id spreads one user across partitions" loading="lazy"></iframe>

**Listing:** paginate with a continuation token rather than returning everything.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/list-pagination-diagram.html" title="Listing blobs one page at a time with a continuation token" loading="lazy"></iframe>

**Replication:** synchronous within a storage cluster before acknowledging (strong consistency locally); asynchronous to another datacenter and region for disaster recovery. A common layout: one local copy, one in another datacenter in the region, one in another region.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/blob-replication-diagram.html" title="One primary and replicas across datacenters and regions" loading="lazy"></iframe>

:::note[Erasure coding]
Split data into k pieces plus m parity pieces (e.g. 8+4); any k pieces rebuild it. Similar durability to 3x replication at **about 1.5x storage**, but reconstruction costs CPU and reads. Good for cold data.
:::

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/erasure-coding-steps.html" title="Erasure coding, step by step" loading="lazy"></iframe>

:::caution[Integrity]
Checksums on every chunk and background scrubbing catch silent corruption that replication alone would copy.
:::

<mark>**Streaming:** read by byte range with an offset so playback starts before the whole file arrives.</mark>

**Caching:** client caches metadata; front-ends cache the partition map; hot chunks cached; public blobs served via CDN.

**Storage tiers:** move inactive data to cold storage (S3 Glacier) with lifecycle rules to cut cost.

## 5. Uploading files in a real system

:::danger[Do not stream large files through your API servers]
They tie up threads and bandwidth.
:::

**Presigned URLs**

1. Client asks your API to upload a file; API checks auth and quota, creates a metadata row (status: pending) and returns a **presigned URL**, a time-limited URL signed with your credentials that allows one PUT to one key.
2. Client uploads directly to blob storage.
3. Storage emits an event (S3 notification) or the client calls "complete"; your service marks the file as uploaded and starts processing (thumbnails, virus scan, transcoding).

- Downloads work the same way: presigned GET URLs for private files, or a CDN with signed URLs or cookies.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/presigned-upload-steps.html" title="A presigned URL upload, step by step" loading="lazy"></iframe>

**Multipart and resumable uploads**

- <mark>Split large files into parts (S3 parts are 5 MB to 5 GB, up to 10,000 parts), upload in parallel, retry only failed parts, then a "complete" call stitches them.</mark>
- Resumable upload (SDI Google Drive): get an upload session URL, send data while tracking progress, resume from the last confirmed offset after a disconnect.
- Clean up abandoned multipart uploads with lifecycle rules.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/multipart-upload-steps.html" title="A multipart upload, step by step" loading="lazy"></iframe>

**Chunking, dedup and delta sync (Dropbox / Google Drive, SDI ch. 15)**

- Split files into blocks (up to 4 MB), hash each block, store blocks as independent objects; a file is an ordered list of block hashes in the metadata database.
- **Dedup:** if a block hash already exists for the account, do not upload it again.
- **Delta sync:** when a file changes, upload only the changed blocks.
- Compress (and encrypt) blocks before storing. SDI puts this in **block servers** rather than every client so the logic lives in one place and is not tamperable.
- Notify other devices via long polling; they download only the changed blocks.

<iframe class="viz" src="/notes/viz/blob-storage-and-file-uploads/chunking-dedup-steps.html" title="Chunking, dedup and delta sync, step by step" loading="lazy"></iframe>

## Why do we use it

- **Large binary data bloats a database,** its backups and its replication, and databases are expensive per byte. Blob stores are cheap, durable and built for large objects, and the database keeps only the metadata and the object key.
- **Durability:** data is replicated (synchronously within a cluster, asynchronously across regions) or erasure coded, with checksums and background scrubbing. S3 claims eleven nines.
- **Presigned URLs** keep large uploads off your API servers, which would otherwise tie up threads and bandwidth.
- **Multipart and resumable uploads** make big files reliable on bad networks: only failed parts are retried.
- **Chunking and hashing** enable dedup and delta sync, so a small edit does not re-upload the whole file.
- **Erasure coding** gives similar durability to 3x replication at about 1.5x storage.

## When do we use it

- **Photos, audio, video, backups, logs and ML datasets:** large, mostly write-once, read-many data.
- **Any user upload:** presigned URLs plus an asynchronous processing pipeline.
- **Big files or flaky connections:** multipart or resumable upload.
- **File sync products (Dropbox, Google Drive):** blocks identified by hash, for dedup and delta sync.
- **Cold data:** erasure coding and cold storage tiers (such as S3 Glacier) with lifecycle rules.
- **Popular public blobs:** serve through a CDN.
- **Not** as a place for small, frequently updated, queryable records. That is a database's job.

## Where do we use it

- **In practice:** Netflix uses S3, YouTube uses Google Cloud Storage and Facebook uses Tectonic. YouTube needs petabytes a day, in several resolutions, replicated across regions.
- **Interview designs:** Dropbox and Google Drive (block storage, metadata DB, dedup, delta sync, notifications), YouTube, Instagram and Netflix (originals in blob storage, a transcoding pipeline, a CDN for delivery), and any feature that accepts user uploads.

## Example

**A photo upload.**

1. The client asks the API to upload a file. The API checks auth and quota, inserts a file row with status `pending`, and returns a presigned PUT URL that expires in minutes.
2. The client uploads the bytes directly to blob storage.
3. Storage emits an object-created event. A worker marks the file uploaded and starts processing (thumbnails, a virus scan, transcoding).
4. Viewers get the file through a CDN, and the database holds only the metadata and the object key.

**A 5 GB video on a flaky mobile connection.** Use a multipart or resumable upload: split into parts, upload in parallel, retry only the failed parts, resume from the last confirmed part after a disconnect, then call complete. Lifecycle rules clean up abandoned uploads.

## 6. Where it shows up in interviews

- **Dropbox / Google Drive:** block storage, metadata DB, presigned or block-server uploads, dedup, delta sync, notifications.
- **YouTube / Instagram / Netflix:** originals in blob storage, transcoding pipeline, CDN for delivery.
- **Any user upload:** presigned URLs plus an async processing pipeline.

:::tip[Say it in the interview]
Bytes in blob storage, metadata in a database, delivery through a CDN.
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why store images in blob storage rather than the database?</strong></summary>

**Answer:** Large binary data bloats the database, its backups and replication, and databases are expensive per byte. Blob stores are cheap, durable and built for large objects; the database keeps only metadata and the object key.

</details>

<details><summary><strong>02 · What is the difference between availability and durability for a blob store?</strong></summary>

**Answer:** Durability means acknowledged data is never lost; availability means you can access it right now. Data can be durable but temporarily unavailable if the metadata service is down.

</details>

<details><summary><strong>03 · Walk through a blob write in the Grokking design.</strong></summary>

**Answer:** The front-end asks the manager for chunk allocation and data nodes, writes each chunk and its replicas to those nodes, the manager records chunk locations in metadata, and the blob's URL is returned.

</details>

<details><summary><strong>04 · Why are deletes done with garbage collection?</strong></summary>

**Answer:** Marking a blob deleted in metadata is instant for the user; physically removing many chunks across nodes is slow, so a background collector reclaims space later, after retention and in-flight reads.

</details>

<details><summary><strong>05 · Erasure coding vs 3x replication?</strong></summary>

**Answer:** Erasure coding (e.g. 8 data + 4 parity) gives similar durability using about 1.5x storage instead of 3x, but rebuilding needs reads from many nodes and CPU, so it suits colder data.

</details>

<details><summary><strong>06 · How does a presigned URL upload work, and why use it?</strong></summary>

**Answer:** The API authorises the user and returns a short-lived signed URL for one object key; the client uploads directly to storage, and a storage event triggers processing. It keeps large uploads off your API servers.

</details>

<details><summary><strong>07 · A user uploads a 5 GB video over a flaky mobile connection. How do you make this reliable?</strong></summary>

**Answer:** Multipart or resumable upload: split into parts, upload in parallel, retry only failed parts, resume from the last confirmed part after disconnects, then complete. Expire abandoned uploads.

</details>

<details><summary><strong>08 · How does Dropbox avoid re-uploading a whole file after a small edit?</strong></summary>

**Answer:** Files are split into blocks identified by hash. Only blocks whose hash changed are uploaded (delta sync), and blocks already stored are not uploaded again (dedup).

</details>

<details><summary><strong>09 · Why do replicas still need checksums?</strong></summary>

**Answer:** Silent corruption (bit rot, bad disks) would otherwise be served or even copied to other replicas. Checksums and background scrubbing detect it and repair from a good copy.

</details>

<details><summary><strong>10 · What happens if the manager (metadata) node fails while data nodes are healthy?</strong></summary>

**Answer:** The bytes are safe but cannot be located or authorised until metadata is available again, so the manager and metadata store must be replicated with failover.

</details>

---

**Sources:** your Blob Storage notes; System Design Interview vol 1, ch. 15 (Google Drive); DDIA ch. 10 (object stores in batch processing); AWS S3 documentation (presigned URLs, multipart limits).
