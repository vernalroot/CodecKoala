# Changelog

All notable changes to CodecKoala will be documented in this file.

The format is based on Keep a Changelog, and this project follows Semantic Versioning.

## [Unreleased]

## [0.2.0] - 2026-12-15

### Added
- Setup, Review and Export screens with a koala illustration, source player and comparison of requested export settings.
- Playback of completed exports, file details, folder access and temporary playback copies for incompatible codecs.
- Audio output formats and automated checks for the desktop workflow.

### Changed
- Settings, history, logs and command editing now open on demand.
- Existing output files require explicit replacement confirmation, including when automatic export is enabled.

## [0.1.0] - 2026-03-02

### Added
- Initial Electron desktop app for generating validated FFmpeg commands from natural-language requests.
- OpenRouter integration for model loading and command generation with repair attempts.
- Renderer workflow for input selection, output selection, model choice, command review, execution logs, and history.
- Main-process validation and guarded FFmpeg execution with strict path and argument checks.
- Linux AppImage packaging configuration and contributor documentation.
