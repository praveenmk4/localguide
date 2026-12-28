# Local Guide | Release readiness

**Current channel** — Public browser beta, 1.3.0-beta.1. Share the production root URL. The QR code stays valid across builds while that address is retained. Earlier bundled APKs need a separate update.

## Field test before expanding access

1. Scan the code on Android Chrome and iPhone Safari. Confirm the guide opens without an account. Deny GPS first and confirm manual browsing works.
2. Allow location outdoors. Check the blue dot against a familiar landmark. Walk 200 metres and confirm nearby results change. Switch apps, return and verify a fresh fix. Stop GPS and confirm it stays off.
3. Visit a park or museum. Check the two-mile list, restaurant distances from the selection, source links, and directions. Record missing attractions or incorrect labels.
4. Start speech, move to a second stop, replay and stop. Check for repeats and stale audio. Test poor reception and unavailable APIs.
5. Report device, OS, browser, beta revision, steps, expected and actual result. Use a public landmark instead of a home address. Remove coordinates and identifying details from screenshots.

## Release decisions and evidence

| Area | Work before launch | Evidence required |
|---|---|---|
| Product | Decide whether sign-in, saved places and background narration are necessary. Keep accounts optional unless a feature requires them. | Approved scope and an owner for each feature |
| Privacy | Document Cloudflare network requests, map tiles, approximate coordinates sent to Wikipedia and Overpass, speech provider and external navigation. Review retention and consent. | Published notice, verified data inventory and permission tests |
| Scale | Measure request volume, latency, throttling and failures. Evaluate providers with production terms, caching, attribution and budgets. | Load test on controlled infrastructure and a tested fallback |
| Android | Choose a production application ID and signing strategy. Check existing testers’ upgrade path. Test native permissions, speech and navigation on physical devices. | Signed release bundle, internal track results, store disclosures and rollback plan |
| iOS | Choose native or cross-platform implementation. Validate foreground location, speech, accessibility and meaningful native features. | TestFlight results, signing, review notes and privacy disclosures |
| Website | Decide on a stable domain before printing permanent signage. Test responsive layout, keyboard use, screen readers and location denial. | Browser matrix, HTTPS, uptime alerts and rollback rehearsal |
| Accounts, if enabled | Review the dormant MFA prototype, enrollment recovery, session expiry, account deletion, abuse controls and email delivery. | End-to-end tests including negative cases and security review |

## Go or hold

Keep store submissions on hold until the team assigns owners, resolves critical GPS, privacy and crash issues, and records test evidence. Recheck each store’s current submission requirements before release. Track fixes in CHANGELOG.md. Verify the deployed revision after each main push. Revert a faulty change with a new commit and confirm the restored behavior. Native releases require a separate signed build and store rollout.
