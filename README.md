# Shiru Torrentio test extension

This repository hosts the Torrentio movie and TV source for testing in Shiru. It queries Torrentio's Stremio-compatible stream API using IMDb IDs and converts real stream hashes into magnet links Shiru can pass to its torrent playback flow. It does not bundle media or start downloads by itself.

## Install in Shiru

1. Open **Settings → Extensions → Sources**.
2. Add this source exactly: `gh:NotSap/Test-Repository`.
3. Open the **Extensions** tab, enable **Torrentio**, and return to an IMDb-backed movie or TV episode.

The source uses Torrentio's default configuration. Result availability, indexer content, and regional access are controlled by Torrentio and its third-party providers. Only download or stream content you are authorized to access.

## License and origin

This repository includes Shiru's `AbstractSource` interface and carries forward Shiru's GPL-3.0 license in `LICENSE`. The Torrentio adapter was added for this test repository on 2026-12-02. The adapter source is provided here for inspection and testing.
