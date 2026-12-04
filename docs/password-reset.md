# Password recovery

Administrators and waiters use the same login page. **Am uitat parola** opens `/admin/forgot-password`. The reset form is `/admin/reset-password`. The pages and the email are Romanian. Neither one says whether the account is an administrator or a waiter.

The server stores only the SHA-256 hash of a 32-byte token, tied to the user, with a 30-minute expiry. The raw token is placed in the email link and is not written to the database, the audit log, or the application log. Using the link once sets `usedAt`, replaces the password with a new Argon2id hash, and deletes that user's sessions. A second use, an expired token, and an unknown token all show the same message.

A request for an unknown address returns the same acceptance message as a request for a known address. Five requests for one address, or twenty from one address, are refused for 15 minutes. Eight token submissions from one address are refused for the same window.

## Platform email

SMTP is one platform setting in the server environment. Venue owners do not enter a mail host, username, or password. Every venue uses that same delivery account. When the account belongs to exactly one venue, the Romanian message names that venue. Otherwise it uses the platform name from the brand profile. The From address stays `SMTP_FROM`.

If the platform variables are missing, self-service email does not claim to send. An authorized venue administrator can still set a temporary waiter password from Personal. That password is not shown again, previous sessions for that account are deleted, and the waiter must replace it at the next login before opening the public platform or the call panel.

## Email delivery

No message is sent until every required variable below is set in `.env.local`. `.env.local` is gitignored. Do not commit the SMTP password.

| Variable | Required | Purpose |
| --- | --- | --- |
| `PUBLIC_BASE_URL` | Yes | Public origin used in the reset link, with no trailing path. Production must be `https://` and must not be localhost. |
| `SMTP_HOST` | Yes | SMTP server hostname. |
| `SMTP_PORT` | No | Defaults to `587`. Use `465` for implicit TLS. |
| `SMTP_SECURE` | No | Set `true` for implicit TLS. Defaults to `true` only when the port is `465`. |
| `SMTP_USER` | Yes | SMTP username. |
| `SMTP_PASSWORD` | Yes | SMTP password. Server-only. |
| `SMTP_FROM` | Yes | From address, for example `Csíki <noreply@example.com>`. |

`AUTH_SECRET` must already be a random value of at least 32 characters. The token hash is `SHA-256(AUTH_SECRET || token)`.

When any required variable is missing, or when `PUBLIC_BASE_URL` is localhost in production, the form says that email recovery is not configured. It does not claim that a message was sent.

Example for a local mailbox and a public HTTPS site:

```
PUBLIC_BASE_URL=https://example.com
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=mailer
SMTP_PASSWORD=replace-with-the-provider-password
SMTP_FROM=Csíki <noreply@example.com>
```

After changing `.env.local`, restart the single development server so the new values load. The running server does not receive email until those values are present and the provider accepts the connection.
