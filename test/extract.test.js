import { describe, expect, it } from 'vitest';

import { extractDirectoryLinks, extractWebsiteCandidates } from '../src/extract.js';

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

describe('extractDirectoryLinks', () => {
    it('keeps same-site detail links and rejects pagination/contact/noisy links', () => {
        const html = `
            <html><body>
                <a href="/private-dentist/manchester-dental/">Manchester Dental</a>
                <a href="/nhs-dentist/another-practice/">Another Practice</a>
                <a href="/find-dentist/manchester?page=2">Next page</a>
                <a href="/contact">Contact us</a>
                <a href="https://external-practice.co.uk/">External practice</a>
            </body></html>`;

        const result = extractDirectoryLinks({
            html,
            sourceUrl: 'https://dentalchoices.org/find-dentist/manchester',
            maxLinks: 10,
        });

        expect(result).toEqual([
            'https://dentalchoices.org/private-dentist/manchester-dental/',
            'https://dentalchoices.org/nhs-dentist/another-practice/',
        ]);
    });

    it('rejects broad directory category and service pages that waste crawl budget', () => {
        const html = `
            <html><body>
                <a href="/dentists/uk/lancashire/manchester/cheadle">Dentists Cheadle</a>
                <a href="/dentists/uk/lancashire/manchester/root-canals">Root Canals</a>
                <a href="/dentists/uk/lancashire/manchester/altrincham/grays-dental-care">Grays Dental Care</a>
                <a href="/dentists/uk/lancashire/manchester/didsbury-dental-practice">Didsbury Dental Practice</a>
            </body></html>`;

        const result = extractDirectoryLinks({
            html,
            sourceUrl: 'https://www.whatclinic.com/dentists/uk/lancashire/manchester',
            maxLinks: 10,
        });

        expect(result).toEqual([
            'https://www.whatclinic.com/dentists/uk/lancashire/manchester/altrincham/grays-dental-care',
            'https://www.whatclinic.com/dentists/uk/lancashire/manchester/didsbury-dental-practice',
        ]);
    });
    it('rejects dental service pages even when the slug contains dental terms', () => {
        const html = `
            <html><body>
                <a href="/dentists/uk/lancashire/manchester/dental-crowns">Dental Crowns</a>
                <a href="/dentists/uk/lancashire/manchester/dental-bridges">Dental Bridges</a>
                <a href="/dentists/uk/lancashire/manchester/manchester-city-center/your-smile-clinic">Your Smile Clinic</a>
            </body></html>`;

        const result = extractDirectoryLinks({
            html,
            sourceUrl: 'https://www.whatclinic.com/dentists/uk/lancashire/manchester',
            maxLinks: 10,
        });

        expect(result).toEqual([
            'https://www.whatclinic.com/dentists/uk/lancashire/manchester/manchester-city-center/your-smile-clinic',
        ]);
    });
});
