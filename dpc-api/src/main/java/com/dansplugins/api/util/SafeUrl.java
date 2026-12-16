package com.dansplugins.api.util;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;

/**
 * Accepts only absolute http(s) URLs for user-supplied links that the site later
 * renders as an href or an image source. A "javascript:" or "data:" value stored
 * here would run in a visitor's browser (stored XSS), so anything else becomes
 * {@code null} (empty) instead.
 */
public final class SafeUrl {

    private static final int MAX_LENGTH = 512;

    private SafeUrl() {
    }

    /** The trimmed URL when it is an absolute http or https URL with a host, else {@code null}. */
    public static String httpOrNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.isEmpty() || trimmed.length() > MAX_LENGTH) {
            return null;
        }
        for (int i = 0; i < trimmed.length(); i++) {
            char c = trimmed.charAt(i);
            if (c <= 0x20 || c == 0x7f) {
                return null; // spaces and control characters never belong in a link
            }
        }
        try {
            URI uri = new URI(trimmed);
            String scheme = uri.getScheme();
            if (scheme == null) {
                return null;
            }
            String lower = scheme.toLowerCase(Locale.ROOT);
            if (!lower.equals("http") && !lower.equals("https")) {
                return null;
            }
            String host = uri.getHost();
            if (host == null || host.isEmpty()) {
                return null;
            }
            return trimmed;
        } catch (URISyntaxException e) {
            return null;
        }
    }
}
