# Town guest book

Lets visitors add their figure and a note to the town. Nothing appears until you approve it.

Run it on any server with Node 22 or newer:

```sh
ADMIN_TOKEN="a long random secret" ALLOW_ORIGIN=https://jeremydarko.me node server/visitors.mjs
```

| Setting | Meaning |
|---|---|
| `ADMIN_TOKEN` | Your password for approving, at least 16 characters. |
| `ALLOW_ORIGIN` | The site's address. Several can be separated by commas. |
| `PORT` | Default 8787. |
| `DATA_FILE` | Where entries are stored. Default `server/data/visitors.json`. Back this up. |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy, so the limit of 3 per hour counts each visitor. |

Put it behind HTTPS (for example with Caddy or nginx), then set the repository variable
`PUBLIC_VISITORS_API` to its address, such as `https://town.example.com`, and deploy the site.
Approve entries at `<address>/admin`.

Addresses of visitors are only held in memory, for the hourly limit. Entries hold the name,
note and figure, plus a hash of a random token from the sender's browser, so that each browser has
one figure at a time. Publishing other people's text makes you responsible for it, so read before
you approve, and say what is stored in the site's privacy notice.
