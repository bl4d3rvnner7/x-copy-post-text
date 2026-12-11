
# Changelog

All notable changes to this project will be documented
in this file.

## [2.2.0] - 2026-12-11

Initial public release.

### Added

- Native "Copy post text" dropdown menu integration.
- Automatic expansion of truncated posts.
- Support for the current X timeline DOM structure.
- Support for individual post pages.
- External link extraction from post text.
- Website preview card URL extraction.
- Automatic t.co URL resolution.
- HTTP redirect handling through `response.finalUrl`.
- HTML meta-refresh redirect support.
- In-memory redirect caching.
- Configurable expansion and network timeouts.
- URL deduplication.
- English and German Show more detection.
- Optional console debug logging.
- Keyboard interaction for the custom menu item.
- Automatic updates through GitHub.

### Changed

- Post expansion is performed on demand instead of
  automatically expanding every post in the timeline.
- Shortened URL resolution uses GET requests to support
  HTML-based redirects.
- Menu scanning is scheduled through requestAnimationFrame.
- Clipboard operations prioritize the Tampermonkey API.
- Debug logging is disabled by default.
- Network requests use anonymous mode.
- Network permissions are restricted to t.co.

### Fixed

- Truncated posts being copied without expansion.
- Show more buttons not being detected in the updated X DOM.
- Website preview links being omitted from copied content.
- Missing attachment IDs on individual post pages.
- Duplicate URLs originating from website preview cards.
- Shortened URLs remaining unresolved when t.co returns
  HTML-based redirects instead of HTTP redirects.
- Asynchronous clipboard operations after post expansion.

### Known Issues

- Some external redirects may require additional
  Tampermonkey permissions.
- Unsupported redirect responses preserve the original
  shortened URL.
- Future X DOM changes may affect compatibility.
- Firefox and alternative userscript managers
  have not been tested.

[Unreleased]: https://github.com/bl4d3rvnner7/x-copy-post-text/compare/v2.2.0...HEAD
[2.2.0]: https://github.com/bl4d3rvnner7/x-copy-post-text/releases/tag/v2.2.0
