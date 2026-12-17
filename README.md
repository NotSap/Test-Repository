# Shiru Torrentio test extension

This repository hosts Torrentio movie and TV source for testing. It queries Torrentio's Stremio-compatible stream API using IMDb IDs and converts real stream hashes into magnet links. It does not bundle media or start downloads by itself.

## Install

1. Open **Settings → Extensions → Sources**.
2. Add this source exactly: `gh:NotSap/Test-Repository`.
3. Open the **Extensions** tab, enable **Torrentio**, and return to an IMDb-backed movie or TV episode.

The source uses Torrentio's default configuration. Result availability, indexer content, and regional access are controlled by Torrentio and its third-party providers. Only download or stream content you are authorized to access.

## License and origin

This repository includes `AbstractSource` interface and carries forward the GPL-3.0 license in `LICENSE`. The Torrentio adapter was added for this test repository on 2026-12-02. The adapter source is provided here for inspection and testing.

## The Pirate Bay allowlist test source

The `The Pirate Bay (Allowlist Only)` source is intentionally dormant: its exact-infohash allowlist in `sources/piratebay.js` is empty, and all search methods return no results before making a network request. If you later add a test hash, only results whose exact infohash is on that allowlist are returned. Add only torrents you are authorized to access and distribute. The adapter uses the APiBay JSON search endpoint and can be enabled in Shiru's Extensions settings like other torrent sources.
