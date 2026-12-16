package com.dansplugins.api.util;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class SafeUrlTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "https://discord.gg/example",
            "http://example.com/a?b=c#d",
            "HTTPS://Example.COM/x",
            "https://img/a.png",
            "https://example.com:8443/path",
    })
    void acceptsHttpAndHttpsUrls(String url) {
        assertThat(SafeUrl.httpOrNull(url)).isEqualTo(url);
    }

    @Test
    void trimsSurroundingWhitespace() {
        assertThat(SafeUrl.httpOrNull("  https://discord.gg/x \n")).isEqualTo("https://discord.gg/x");
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {
            "   ",
            "javascript:alert(1)",
            "JaVaScRiPt:alert(1)",
            " javascript:alert(1)",
            "java\nscript:alert(1)",
            "jav\tascript:alert(1)",
            "data:text/html,<script>alert(1)</script>",
            "vbscript:msgbox(1)",
            "file:///etc/passwd",
            "ftp://example.com/x",
            "//example.com/x",
            "/relative/path",
            "discord.gg/example",
            "https:///nohost",
            "http:nohost",
            "https://exa mple.com/x",
            "https://exa\u0000mple.com/",
            "mailto:a@b.c",
    })
    void rejectsEverythingElse(String url) {
        assertThat(SafeUrl.httpOrNull(url)).isNull();
    }

    @Test
    void rejectsOverlongUrls() {
        assertThat(SafeUrl.httpOrNull("https://example.com/" + "a".repeat(600))).isNull();
    }
}
