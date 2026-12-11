
# X / Twitter - Copy Post Text

![Version](https://img.shields.io/badge/version-2.2.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Tampermonkey](https://img.shields.io/badge/Tampermonkey-supported-orange)
![Language](https://img.shields.io/badge/language-JavaScript-yellow)

A lightweight userscript for X (formerly Twitter) that adds a
**Copy post text** option to the native post dropdown menu.

Automatically expand long posts, extract external links and
resolve shortened URLs before copying the content to your
clipboard.

## Features

- Native dropdown menu integration
- Automatic "Show more" expansion
- Copy complete post text
- Timeline and individual post page support
- External link extraction
- Website preview card extraction
- Automatic t.co URL resolution
- HTTP redirect and HTML meta-refresh support
- Duplicate URL removal
- In-memory redirect cache
- Configurable request timeouts
- Clipboard integration
- English and German Show more detection
- Optional debug logging
- Automatic updates through Tampermonkey

## Installation

### Requirements

- A compatible web browser
- [Tampermonkey](https://www.tampermonkey.net/)

### Install Userscript

1. Install the Tampermonkey browser extension.
2. Open the installation link below.
3. Confirm the installation in Tampermonkey.
4. Reload X or Twitter.

**[Install X / Twitter - Copy Post Text](https://raw.githubusercontent.com/bl4d3rvnner7/x-copy-post-text/main/x-copy-post-text.user.js)**

## Usage

1. Open X or Twitter.
2. Click the three-dot menu on any supported post.
3. Select **Copy post text**.
4. Paste the copied content wherever you need it.

Long posts are automatically expanded before copying.

External links and website preview URLs are included
in the copied content. Shortened URLs are resolved
whenever possible.

## How It Works

The userscript observes DOM changes and integrates a custom
menu item into the existing X post dropdown.

When the copy option is selected, the script:

1. Identifies the selected post.
2. Expands truncated post text.
3. Waits for the DOM to update.
4. Extracts text, emojis and links.
5. Collects external website preview URLs.
6. Attempts to resolve shortened URLs.
7. Removes duplicate URL lines.
8. Copies the resulting content to the clipboard.

## Configuration

The following settings can be modified directly in
the userscript:

| Setting | Default | Description |
| --- | --- | --- |
| `DEBUG` | `false` | Enable console debug logging |
| `INCLUDE_CARD_LINKS` | `true` | Include website preview URLs |
| `RESOLVE_SHORT_LINKS` | `true` | Resolve shortened URLs |
| `EXPAND_TIMEOUT` | `3500` | Post expansion timeout in ms |
| `REDIRECT_TIMEOUT` | `5000` | URL resolution timeout in ms |

## Permissions

The userscript uses the following Tampermonkey permissions:

| Permission | Purpose |
| --- | --- |
| `GM_setClipboard` | Copy processed content to the clipboard |
| `GM_xmlhttpRequest` | Resolve shortened URLs |
| `@connect t.co` | Allow requests to the X URL shortener |

No wildcard network permissions are requested.

## Privacy

- No analytics or telemetry are included.
- No external URL resolution service is used.
- No post content is intentionally transmitted to third-party services.
- URL resolution is initiated only when copying a post.
- URL resolution requests use anonymous mode.
- Redirect results are cached in memory.
- Debug logging is disabled by default.

Resolving shortened URLs requires network requests to t.co
and may involve HTTP redirects to destination websites,
subject to Tampermonkey permissions.

## Compatibility

| Environment | Status |
| --- | --- |
| X / Twitter timeline | Tested |
| Individual post pages | Tested |
| Chromium-based browser with Tampermonkey | Tested |
| Firefox | Not tested |
| Violentmonkey | Not tested |
| Greasemonkey | Not tested |

## Known Limitations

- X may change its DOM structure without notice.
- Some shortened URLs may not resolve successfully.
- Failed URL resolution preserves the original short URL.
- Additional destination domain permissions may be required.
- Localized interfaces other than English and German
  have not been tested.
- URL resolution does not verify destination safety.
- Automated regression tests are not currently available.

## Troubleshooting

If the script stops working, enable debug logging:

```javascript
const DEBUG = true;
```

Reload X, open the browser developer console and
filter the output by:

```text
[X Copy]
```

When reporting an issue, please include:

- Userscript version
- Browser and browser version
- Tampermonkey version
- Timeline or individual post page
- Relevant console output
- Steps to reproduce the issue

Remove personal information and sensitive URLs before
sharing debug logs.

## Updates

The userscript supports automatic updates through Tampermonkey.

Update and download URLs point to the main branch
of this repository.

See [CHANGELOG.md](CHANGELOG.md) for version history.

## Contributing

Bug reports, feature requests and pull requests are welcome.

Please use the repository's issue tracker to report problems
or suggest improvements.

## License

This project is licensed under the MIT License.

See [LICENSE](LICENSE) for details.

## Disclaimer

This is an independent, unofficial userscript.

It is not affiliated with, endorsed by or maintained by
X Corp. or Twitter.
