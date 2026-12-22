# Professional hosted header candidate

This is a source-controlled **candidate**, not the installed production nginx configuration. Do not copy a complete server block or activate it from a deployment workflow.

1. Check the installed Professional virtual host, including every aliased HTML route, worker-specific policy and nested location. Back up the configuration and verify the current release. Place the generated map in the nginx `http` context only.
2. Apply these headers only to the Professional HTTPS host and any nested locations overriding header inheritance. Replace existing copies; do not append duplicates.

       add_header Content-Security-Policy $bc1q21_professional_csp always;
       add_header Permissions-Policy "camera=(self), microphone=(), geolocation=()" always;
       add_header Referrer-Policy "no-referrer" always;
       add_header Strict-Transport-Security "max-age=63072000" always;

   Keep the current same-origin framing and all existing asset, cache, worker and TLS safeguards. Match all existing URL aliases to the reviewed map before activation. Do not change the Retail host. Do not add includeSubDomains at apex or preload until all subdomains and certificate renewal are verified.
3. Test nginx with the candidate in an isolated fixture, then `nginx -t` on the VPS. With separate owner approval, reload and verify all eight pages, creator iframe, Jade camera, funding/claim, USD display, worker and public asset integrity. Roll back the backed-up configuration if any check fails.
4. Hosted pages restrict loopback connections; the standalone viewer retains its existing local service policy. Existing approved HTTPS services are retained. Inline index scripts are pinned by SHA-256 instead of requiring additional deployed files; inline styles are unchanged. The map does not add a reporting endpoint: a privacy-reviewed endpoint is a separate gate rather than collecting URLs containing public gift details.

Check consistency with `python3 -B infrastructure/nginx/professional-csp.py --check`. This candidate neither edits DNS nor changes certificate issuance or email policy. Confirm active certificate issuer, Certbot scheduler, renewal and all subdomain dependencies before separate CAA/HSTS/DNS approval.
