import {describe, expect, it} from 'vitest';
import {safeHttpUrl} from '../utils/safeUrl';

describe('safeHttpUrl', () => {
    it('keeps http and https URLs', () => {
        expect(safeHttpUrl('https://discord.gg/example')).toBe('https://discord.gg/example');
        expect(safeHttpUrl('  http://example.com/a?b=c  ')).toBe('http://example.com/a?b=c');
        expect(safeHttpUrl('HTTPS://Example.COM/x')).toBe('https://example.com/x');
    });

    it.each([
        'javascript:alert(1)',
        'JaVaScRiPt:alert(1)',
        ' javascript:alert(1)',
        'java\nscript:alert(1)',
        'jav\tascript:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'vbscript:msgbox(1)',
        'file:///etc/passwd',
        'ftp://example.com/x',
        '//example.com/x',
        '/relative',
        'discord.gg/example',
        'https://',
        'https://exa mple.com',
        '',
        '   ',
    ])('rejects %j', (value) => {
        expect(safeHttpUrl(value)).toBeNull();
    });

    it('rejects non-strings', () => {
        expect(safeHttpUrl(null)).toBeNull();
        expect(safeHttpUrl(undefined)).toBeNull();
        expect(safeHttpUrl(42)).toBeNull();
        expect(safeHttpUrl({})).toBeNull();
    });
});
