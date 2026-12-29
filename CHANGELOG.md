# Local Guide changelog

## Unreleased

## 1.3.0-beta.7 — 2026-12-28

- Keep manual zoom and pan through GPS and data updates. Recenter restores tracking.
- Search loaded places locally and submit a name to Wikipedia to find mapped places beyond two miles. Include loaded restaurants in search results.
- Limit GPS jitter, reuse nearby rows, render restaurant details in batches of ten, and share one list between the map and dialog.


## 1.3.0-beta.5 — 2026-12-28

- Request coordinates for all 50 fallback candidates so later results can appear on the map.

- Serve cached Wikipedia landmarks during attraction provider throttling or failures. Label limited coverage and separate restaurant and attraction cooldowns.

## 1.3.0-beta.4 — 2026-12-28

- Use a bounded POST query for shared attraction discovery to reduce upstream failures.

- Share nearby results for 15 minutes per Cloudflare data center and rounded area. Keep browser caching, distance filtering and direct fallback on gateway errors.

## 1.3.0-beta.3 — 2026-12-28

- Search the nearby list by attraction name or type without network requests while typing.
- Reuse history, restaurant and attraction responses for 15 minutes in the same tab. Allow up to 30 minutes on refresh failure and back off on HTTP 429 or 503.

## 1.3.0-beta.2 — 2026-12-28

- Add a Feedback dialog for bugs and suggestions. GitHub drafts include the beta version and tester-entered text. Testers review and publish using their own GitHub accounts.

## 1.3.0-beta.1 — 2026-12-28

- Publish a browser beta through Cloudflare Workers static assets on main. No account or installation required.
- Exclude authentication, APKs and signing materials. Add the release readiness plan and mobile permission help.

## 1.2.0 — 2026-12-28

- Resume live location after returning to the app and request fresh coordinates when updates stall.
- Add nearby attractions, parks, cafés and entertainment venues from OpenStreetMap. Filter school listings and keep the two-mile search radius.
- Android version 1.2, build 3. Tested with simulated movement and place data. APK signature verified. Physical device testing pending.

## 1.0.0 — Initial prototype

- Introduced the Beachwood guide, GPS previews, Wikipedia discovery, restaurant lists, directions, voice narration and a bundled Android app.
