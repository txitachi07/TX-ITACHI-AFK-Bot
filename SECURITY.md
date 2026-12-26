# Security

- Never commit Microsoft/Xbox tokens, `.env`, `.auth/`, dashboard tokens, or webhook URLs.
- If a credential was ever committed, rotate/revoke it; deleting the file in a later commit does not make the old credential safe.
- Keep the dashboard behind a strong secret and use HTTPS when exposing it publicly.
- Do not expose the dashboard port to the public internet without a trusted HTTPS reverse proxy and access controls.
