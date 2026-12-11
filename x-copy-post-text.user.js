// ==UserScript==
// @name         X / Twitter - Copy Post Text
// @version      2.2.0
// @namespace    https://github.com/bl4d3rvnner7/x-copy-post-text
// @description  Copy full post text, expand posts and resolve external links
// @author       bl4d3rvnner7
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @connect      t.co
// @homepageURL  https://github.com/bl4d3rvnner7/x-copy-post-text
// @updateURL    https://raw.githubusercontent.com/bl4d3rvnner7/x-copy-post-text/main/x-copy-post-text.user.js
// @downloadURL  https://raw.githubusercontent.com/bl4d3rvnner7/x-copy-post-text/main/x-copy-post-text.user.js
// @supportURL   https://github.com/bl4d3rvnner7/x-copy-post-text/issues
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    // CONFIGURATION

    const DEBUG = false;
    const INCLUDE_CARD_LINKS = true;
    const RESOLVE_SHORT_LINKS = true;

    const EXPAND_TIMEOUT = 3500;
    const REDIRECT_TIMEOUT = 5000;

    const POST_SELECTOR = '[role="article"], article';

    const MORE_SELECTOR = [
        '[data-slot="xds-menu-trigger"][aria-label="More"]',
        '[data-testid="caret"]',
        '[aria-haspopup="menu"][aria-label="Mehr"]',
    ].join(', ');

    const redirectCache = new Map();

    let currentTweet = null;
    let currentTrigger = null;

    // DEBUG

    function debug(...args) {
        if (DEBUG) {
            console.log('[X Copy]', ...args);
        }
    }

    function sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    // POST DETECTION

    function getPost(el) {
        return el.closest('[role="article"]') || el.closest('article');
    }

    function getTextRoot(post) {
        return (
            post?.querySelector('[data-testid="tweetText"]') ||
            post?.querySelector('[id$="-text"]') ||
            post?.querySelector(
                'div.whitespace-pre-wrap[lang], ' +
                    'div.whitespace-pre-wrap[dir="auto"]',
            )
        );
    }

    function getPostKey(post) {
        if (!post) return '';

        const path = post.getAttribute('data-href');

        if (path) return path;

        return (
            [...post.querySelectorAll('a[href]')]
                .map((a) => a.getAttribute('href'))
                .find((h) => /^\/[^/]+\/status\/\d+$/.test(h)) || ''
        );
    }

    function locatePost(original, key) {
        if (original?.isConnected && (!key || getPostKey(original) === key)) {
            return original;
        }

        if (!key) return null;

        return (
            [...document.querySelectorAll(POST_SELECTOR)].find(
                (p) => getPostKey(p) === key,
            ) || null
        );
    }

    // SHOW MORE EXPANSION

    function isShowMore(el) {
        return (
            el.matches('[data-testid="tweet-text-show-more-link"]') ||
            /^(show more|mehr anzeigen|weiterlesen)$/i.test(
                el.textContent.trim(),
            )
        );
    }

    function findShowMore(post) {
        if (!post) return null;

        const old = post.querySelector(
            '[data-testid="tweet-text-show-more-link"]',
        );

        if (old) return old;

        const root = getTextRoot(post);

        if (!root) return null;

        const scope = root.matches('[id$="-text"]') ? root.parentElement : root;

        return (
            [...scope.querySelectorAll('button, a, [role="button"]')].find(
                isShowMore,
            ) || null
        );
    }

    async function expandShowMore(post) {
        const key = getPostKey(post);

        post = locatePost(post, key);

        if (!post) {
            throw new Error('Post no longer available');
        }

        const button = findShowMore(post);

        if (!button) {
            debug('No expansion required');
            return post;
        }

        const before = getTextRoot(post)?.textContent.trim() || '';
        const start = performance.now();

        debug('Expanding post:', key);
        debug('Before length:', before.length);

        button.click();

        while (performance.now() - start < EXPAND_TIMEOUT) {
            await sleep(80);

            const updated = locatePost(post, key);
            const root = getTextRoot(updated);

            if (!root) continue;

            const after = root.textContent.trim();

            if (!findShowMore(updated) && after.length > before.length) {
                debug('Expansion successful', {
                    post: key,
                    before: before.length,
                    after: after.length,
                    added: after.length - before.length,
                    runtimeMs: Math.round(performance.now() - start),
                });

                return updated;
            }
        }

        throw new Error('Post expansion could not be verified');
    }

    // URL UTILITIES

    function httpUrl(value) {
        if (typeof value !== 'string') return '';

        const cleaned = value.trim();

        if (!/^https?:\/\//i.test(cleaned)) return '';

        try {
            return new URL(cleaned).href;
        } catch {
            return '';
        }
    }

    function isExternal(url) {
        if (!url) return false;

        try {
            const host = new URL(url).hostname;

            return !/(^|\.)(x\.com|twitter\.com|twimg\.com)$/i.test(host);
        } catch {
            return false;
        }
    }

    function isShortLink(url) {
        return /^https:\/\/t\.co\/[a-zA-Z0-9]+$/i.test(url);
    }

    function linkInfo(a) {
        const href = httpUrl(a.getAttribute('href'));

        const expanded =
            httpUrl(a.getAttribute('data-expanded-url')) ||
            httpUrl(a.getAttribute('title'));

        return {
            href,
            url: expanded || href,
        };
    }

    // REDIRECT RESOLUTION

    function extractMetaRefresh(html) {
        if (typeof html !== 'string' || !html) {
            return '';
        }

        const template = document.createElement('template');
        template.innerHTML = html;

        if (
            /unsafe|malicious|blocked|security warning|phishing/i.test(
                template.content.textContent,
            )
        ) {
            return '';
        }

        const meta = [
            ...template.content.querySelectorAll('meta[http-equiv]'),
        ].find(
            (el) =>
                el.getAttribute('http-equiv')?.toLowerCase().trim() ===
                'refresh',
        );

        if (!meta) return '';

        const content = meta.getAttribute('content') || '';

        const match = content.match(/^\s*0\s*;\s*url\s*=\s*(.+)$/i);

        if (!match) return '';

        const url = httpUrl(match[1].trim().replace(/^['"]|['"]$/g, ''));

        if (!url || isShortLink(url)) return '';

        return url;
    }

    async function resolveRedirect(url) {
        if (!RESOLVE_SHORT_LINKS || !isShortLink(url)) {
            return url;
        }

        if (redirectCache.has(url)) {
            debug('Redirect cache hit:', url);
            return redirectCache.get(url);
        }

        return new Promise((resolve) => {
            const start = performance.now();

            let request;
            let timer;
            let finished = false;

            function finish(finalUrl, status) {
                if (finished) return;

                finished = true;

                clearTimeout(timer);

                finalUrl = httpUrl(finalUrl) || url;

                if (finalUrl !== url && !isShortLink(finalUrl)) {
                    redirectCache.set(url, finalUrl);
                }

                debug('Redirect result:', {
                    originalUrl: url,
                    finalUrl,
                    redirected: finalUrl !== url,
                    status,
                    runtimeMs: Math.round(performance.now() - start),
                });

                resolve(finalUrl);
            }

            timer = setTimeout(() => {
                finish(url, 'TIMEOUT');

                try {
                    request?.abort();
                } catch {
                }
            }, REDIRECT_TIMEOUT);

            debug('Resolving short link:', url);

            try {
                request = GM_xmlhttpRequest({
                    method: 'GET',
                    url: url,
                    anonymous: true,
                    timeout: REDIRECT_TIMEOUT,
                    responseType: 'text',

                    onload(response) {
                        let finalUrl = httpUrl(response.finalUrl) || url;
                        let method = 'HTTP';

                        if (finalUrl === url || isShortLink(finalUrl)) {
                            const metaUrl = extractMetaRefresh(
                                response.responseText,
                            );

                            if (metaUrl) {
                                finalUrl = metaUrl;
                                method = 'META_REFRESH';
                            } else {
                                method = 'UNRESOLVED';
                            }
                        }

                        debug('Redirect analysis:', {
                            status: response.status,
                            responseLength: response.responseText?.length || 0,
                            resolutionMethod: method,
                            redirected: finalUrl !== url,
                        });

                        finish(finalUrl, response.status);
                    },

                    onerror(error) {
                        debug('Redirect error:', error);
                        finish(url, 'ERROR');
                    },

                    ontimeout() {
                        finish(url, 'TIMEOUT');
                    },

                    onabort() {
                        finish(url, 'ABORTED');
                    },
                });
            } catch (error) {
                debug('Redirect exception:', error);
                finish(url, 'EXCEPTION');
            }
        });
    }

    async function resolveShortLinks(text) {
        if (!RESOLVE_SHORT_LINKS) return text;

        const links = [
            ...new Set(text.match(/https:\/\/t\.co\/[a-zA-Z0-9]+/g) || []),
        ];

        if (!links.length) {
            debug('No short links found');
            return text;
        }

        debug('Unique short links:', links.length);

        const resolved = await Promise.all(
            links.map(async (original) => ({
                original,
                final: await resolveRedirect(original),
            })),
        );

        const replacements = new Map(
            resolved.map(({ original, final }) => [original, final]),
        );

        if (DEBUG) {
            console.table(resolved);
        }

        return text.replace(
            /https:\/\/t\.co\/[a-zA-Z0-9]+/g,
            (url) => replacements.get(url) || url,
        );
    }

    // EXTERNAL LINK CARD DETECTION

    function getCardLinks(post) {
        if (!post) return [];

        const selectors = [
            '[id$="-attachments"] a[href]',
            '[data-testid="card.wrapper"] a[href]',
            'a[data-testid="card.wrapper"][href]',
            'a[target="_blank"][href][rel~="noopener"]',
        ];

        const links = [...new Set(post.querySelectorAll(selectors.join(', ')))];

        debug('Card link candidates:', links.length);

        return links.filter((a) => {
            const { url } = linkInfo(a);
            return isExternal(url);
        });
    }

    // POST TEXT EXTRACTION

    function extractTweetText(post) {
        const root = getTextRoot(post);
        const cards = getCardLinks(post);

        const preferred = new Map();
        const used = new Set();

        const textLinks = root ? [...root.querySelectorAll('a[href]')] : [];

        debug('Inline links:', textLinks.length);
        debug('Attachment links:', cards.length);

        for (const a of [...textLinks, ...cards]) {
            const { href, url } = linkInfo(a);

            if (href && url && (!preferred.has(href) || url !== href)) {
                preferred.set(href, url);
            }
        }

        function getUrl(a) {
            const { href, url } = linkInfo(a);

            return preferred.get(href) || url;
        }

        let output = '';

        function walk(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                output += node.textContent;
                return;
            }

            if (node.nodeType !== Node.ELEMENT_NODE) {
                return;
            }

            if (
                node.matches('button, a, [role="button"]') &&
                isShowMore(node)
            ) {
                return;
            }

            if (node.tagName === 'BR') {
                output += '\n';
                return;
            }

            if (node.tagName === 'IMG' && node.alt) {
                output += node.alt;
                return;
            }

            if (node.tagName === 'A') {
                const url = getUrl(node);

                if (isExternal(url)) {
                    output += url;
                    used.add(url);
                    return;
                }
            }

            node.childNodes.forEach(walk);
        }

        if (root) walk(root);

        output = output
            .replace(/[ \t]+\n/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .replace(/[ \t]{2,}/g, ' ')
            .trim();

        // Append unique card URLs

        if (INCLUDE_CARD_LINKS) {
            const links = [];

            for (const a of cards) {
                const url = getUrl(a);

                if (!isExternal(url) || used.has(url)) {
                    continue;
                }

                used.add(url);
                links.push(url);
            }

            debug('Unique card URLs:', links);

            if (links.length) {
                output = [output, links.join('\n')]
                    .filter(Boolean)
                    .join('\n\n');
            }
        }

        debug('Extracted characters:', output.length);

        return output;
    }

    // REMOVE DUPLICATE APPENDED URL LINES

    function deduplicateUrlLines(text) {
        const seen = new Set();

        return text
            .split('\n')
            .filter((line) => {
                const url = httpUrl(line.trim());

                if (!url || /\s/.test(line.trim())) {
                    return true;
                }

                if (seen.has(url)) return false;

                seen.add(url);

                return true;
            })
            .join('\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    // TRACK SELECTED POST

    document.addEventListener(
        'click',
        (e) => {
            if (!(e.target instanceof Element)) return;

            const trigger = e.target.closest(MORE_SELECTOR);

            if (trigger) {
                currentTweet = getPost(trigger);
                currentTrigger = trigger;

                debug('Selected post:', getPostKey(currentTweet));

                scheduleScan();
            } else if (
                e.target.closest(
                    '[aria-haspopup="menu"], ' +
                        '[data-slot="xds-menu-trigger"]',
                )
            ) {
                currentTweet = null;
                currentTrigger = null;
            }
        },
        true,
    );

    // CLIPBOARD

    async function writeClipboard(text) {
        if (typeof GM_setClipboard === 'function') {
            await GM_setClipboard(text, 'text');
        } else {
            await navigator.clipboard.writeText(text);
        }
    }

    // CUSTOM MENU ITEM

    function createCopyMenuItem(tweet) {
        const item = document.createElement('div');

        item.className = [
            'relative',
            'flex',
            'cursor-pointer',
            'items-center',
            'font-medium',
            'outline-hidden',
            'transition-[background-color]',
            'duration-100',
            'ease-out',
            'text-primary',
            'hover:bg-[var(--x-hover-subtle)]',
            'focus-visible:bg-[var(--x-hover-subtle)]',
            'gap-3',
            'px-3',
            'py-[10px]',
            'text-body',
            'rounded-md',
            'copy-post-button',
        ].join(' ');

        item.setAttribute('role', 'menuitem');
        item.setAttribute('data-slot', 'xds-menu-item');

        item.tabIndex = 0;

        item.innerHTML = `
            <span class="relative shrink-0 [&_svg]:size-[20px]">
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    width="20"
                    height="20"
                    aria-hidden="true"
                    style="width:20px;height:20px;display:block;"
                >
                    <path d="M16 1H6C4.9 1 4 1.9 4 3v12h2V3h10V1zm3 4H10c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h9c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H10V7h9v14z"/>
                </svg>
            </span>

            <div class="relative min-w-0 flex-1 copy-post-label">
                Copy post text
            </div>
        `;

        const label = item.querySelector('.copy-post-label');
        const postKey = getPostKey(tweet);

        let busy = false;

        item.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();

            if (busy) return;

            busy = true;

            const start = performance.now();

            try {
                debug('Copy operation started:', postKey);

                const selected = locatePost(tweet, postKey);

                if (!selected) {
                    throw new Error('Selected post unavailable');
                }

                label.textContent = 'Expanding…';

                const expanded = await expandShowMore(selected);

                label.textContent = 'Extracting text…';

                let text = extractTweetText(expanded);

                if (!text) {
                    throw new Error('No post text found');
                }

                label.textContent = 'Resolving links…';

                text = await resolveShortLinks(text);

                text = deduplicateUrlLines(text);

                await writeClipboard(text);

                label.textContent = 'Copied!';

                debug('Clipboard success', {
                    characters: text.length,
                    runtimeMs: Math.round(performance.now() - start),
                });
            } catch (error) {
                console.error('[X Copy] Copy failed:', error);

                label.textContent = 'Copy failed – retry';
            } finally {
                setTimeout(() => {
                    label.textContent = 'Copy post text';
                    busy = false;
                }, 1800);
            }
        });

        item.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                item.click();
            }
        });

        return item;
    }

    // MENU INJECTION

    function addCopyButtonToMenu(menu) {
        if (!currentTweet?.isConnected || !currentTrigger?.isConnected) {
            return;
        }

        if (currentTrigger.getAttribute('aria-expanded') === 'false') {
            return;
        }

        if (menu.querySelector('.copy-post-button')) {
            return;
        }

        const items = [...menu.querySelectorAll('[role="menuitem"]')];

        if (!items.length) return;

        const anchor =
            items.find((el) =>
                /embed post|report post|post einbetten|post melden/i.test(
                    el.textContent,
                ),
            ) || items[items.length - 1];

        anchor.parentNode.insertBefore(
            createCopyMenuItem(currentTweet),
            anchor,
        );

        debug('Copy menu item injected');
    }

    // MUTATION OBSERVER

    let scheduled = false;

    function scanMenus() {
        scheduled = false;

        if (!currentTweet || !currentTrigger) return;

        document
            .querySelectorAll('[data-testid="Dropdown"], [role="menu"]')
            .forEach((menu) => {
                if (
                    menu.matches('[role="menu"]') &&
                    menu.querySelector('[data-testid="Dropdown"]')
                ) {
                    return;
                }

                addCopyButtonToMenu(menu);
            });
    }

    function scheduleScan() {
        if (scheduled || !currentTweet) return;

        scheduled = true;

        requestAnimationFrame(scanMenus);
    }

    const observer = new MutationObserver(scheduleScan);

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-expanded'],
    });

    debug('Version 2.2 initialized', {
        expandTimeout: EXPAND_TIMEOUT,
        redirectTimeout: REDIRECT_TIMEOUT,
        resolveShortLinks: RESOLVE_SHORT_LINKS,
        includeCardLinks: INCLUDE_CARD_LINKS,
        debug: DEBUG,
    });
})();
