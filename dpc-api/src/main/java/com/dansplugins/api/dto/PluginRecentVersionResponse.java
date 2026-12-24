package com.dansplugins.api.dto;

import com.dansplugins.api.entity.PluginVersion;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;

@Schema(description = "One recent release of one plugin, for a page or feed that lists releases across the catalogue")
public record PluginRecentVersionResponse(
        String slug,
        @Schema(description = "The plugin's name in the catalogue")
        String title,
        String tag,
        Instant publishedAt,
        String htmlUrl,
        @Schema(description = "The start of the release notes in Markdown, whole lines where possible; "
                + "null when the release has none", nullable = true)
        String notes,
        @Schema(description = "Whether notes leaves out the rest of the release notes")
        boolean notesCut
) {
    /** Longest notes served per row: enough for a summary, so a page of rows stays small. */
    public static final int MAX_NOTES_LENGTH = 2000;

    public static PluginRecentVersionResponse from(PluginVersion version) {
        String changelog = version.getChangelog();
        boolean cut = changelog != null && changelog.length() > MAX_NOTES_LENGTH;
        return new PluginRecentVersionResponse(
                version.getPlugin().getSlug(),
                version.getPlugin().getTitle(),
                version.getTag(),
                version.getPublishedAt(),
                version.getHtmlUrl(),
                cut ? startOf(changelog) : changelog,
                cut
        );
    }

    /** Ends at the last whole line that fits, or mid-line when the first line alone is too long. */
    private static String startOf(String changelog) {
        int end = changelog.lastIndexOf('\n', MAX_NOTES_LENGTH);
        if (end <= 0) {
            // Never between the two halves of a surrogate pair, such as an emoji.
            end = Character.isHighSurrogate(changelog.charAt(MAX_NOTES_LENGTH - 1))
                    ? MAX_NOTES_LENGTH - 1 : MAX_NOTES_LENGTH;
        }
        return changelog.substring(0, end).stripTrailing();
    }
}
