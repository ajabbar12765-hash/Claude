# New Year wishes for Amaar

Guests send a wish and watch it launch as their own firework over Karachi. At midnight
(1 January 2027, Karachi time) every wish flies again in one show.

- `/` is the public page. `/inbox` is the private inbox, opened with `INBOX_PASSCODE`.
- Names and messages are only ever returned by `/api/inbox`.
- Wishes are stored in one private Vercel Blob file.
- Run locally with `npm i && npm run dev`. The local passcode is `dev`. Set `MIDNIGHT_OVERRIDE`
  to an ISO time to test the midnight switch.
