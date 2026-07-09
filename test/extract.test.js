import { describe, expect, it } from 'vitest';

import { extractWebsiteCandidates } from '../src/extract.js';

describe('extractWebsiteCandidates', () => {
    it('dedupes real business websites and rejects noisy directory/social links', () => {
        const html = `
            <html><body>
                <a href="https://directory.example/listing/acme-dental">Directory profile</a>
                <a href="https://www.acmedental.co.uk/?utm_source=directory">Visit website</a>
                <a href="https://acmedental.co.uk/contact">Acme Dental</a>
                <a href="https://facebook.com/acmedental">Facebook</a>
                <a href="https://maps.google.com/?q=acme">Map</a>
                <a href="mailto:hello@acmedental.co.uk">Email</a>
                <a href="/internal/profile">Internal profile</a>
            </body></html>`;

        const result = extractWebsiteCandidates({
            html,
            sourceUrl: 'https://directory.example/search?q=dentist+manchester',
            includeDomains: [],
            excludeDomains: ['directory.example'],
            minConfidence: 40,
        });

        expect(result).toHaveLength(1);
        expect(result[0]).toMatchObject({
            url: 'https://www.acmedental.co.uk/',
            domain: 'acmedental.co.uk',
            anchorText: 'Visit website',
            confidence: 90,
        });
    });

    it('honors include domains and keeps lower-confidence matching websites', () => {
        const html = `
            <html><body>
                <a href="https://clinic-one.com/about">Clinic One</a>
                <a href="https://other-site.com/about">Other Site</a>
            </body></html>`;

        const result = extractWebsiteCandidates({
            html,
            sourceUrl: 'https://source.test/page',
            includeDomains: ['clinic-one.com'],
            excludeDomains: [],
            minConfidence: 20,
        });

        expect(result.map((item) => item.domain)).toEqual(['clinic-one.com']);
        expect(result[0].reason).toContain('included domain');
    });
});
