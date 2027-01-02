# Town guest book

Lets visitors add their figure to the town with their name and, if they like, age, pronouns and a
a quote they say often and one link. Nothing appears until you approve it, so open each link
yourself before you do.

Run it on any server with Node 22 or newer:

```sh
ADMIN_TOKEN="a long random secret" ALLOW_ORIGIN=https://jeremydarko.me node server/visitors.mjs
```

| Setting | Meaning |
|---|---|
| `ADMIN_TOKEN` | Your password for approving, at least 8 characters. Ten wrong tries lock an address out for 15 minutes. |
| `ALLOW_ORIGIN` | The site's address. Several can be separated by commas. |
| `PORT` | Default 8787. |
| `HOST` | Address to listen on. Default: every address. Use `0.0.0.0` on Nest, so nothing is served over the container's public IPv6. |
| `DATA_FILE` | Where entries are stored. Default `server/data/visitors.json`. Back this up. |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy, so the limit of 3 per hour counts each visitor. |

Put it behind HTTPS (for example with Caddy or nginx), then set the repository variable
`PUBLIC_VISITORS_API` to its address, such as `https://town.example.com`, and deploy the site.
## Looking after it

At `<address>/admin/`, signed in with `ADMIN_TOKEN`, you approve entries, edit their words or their
figure, take them out of town again or delete them. The page shows the real 3D figures and uses the
site's own figure editor, so it is built from the site and served by `site.mjs`:

```sh
npm run admin:build                      # the admin pages alone, into server/web/
DIST=server/web node server/site.mjs     # with the guest book's settings, as above
```

Run it this way in place of `visitors.mjs`, which has no page of its own. Build again after changing
the figure or the editor. The whole site on Nest (below) builds these pages with everything else.

Addresses of visitors are only held in memory, for the hourly limit. Entries hold the name,
age, pronouns, how they know you, quote, one link and figure, plus a hash of a random token from the sender's browser, so that each browser has
one figure at a time. Publishing other people's text makes you responsible for it, so read before
you approve, and say what is stored in the site's privacy notice.

Ages are optional and public. In Germany, someone under 16 needs a parent's consent for a site to
process what they give on consent, so don't approve an entry that looks like a young child's.

## The whole site on Nest

`server/site.mjs` serves the built pages and the guest book from one process, so nothing else is
needed. `server/nest/` runs it on [Hack Club's Nest](https://hackclub.app): every five minutes the
server looks for a new commit on `main`, builds it and switches over, and goes back if the new one
doesn't answer.

1. Copy `server/nest/` to the server and run `sudo bash install.sh`.
2. Check `/etc/portfolio.env`: the addresses the site is opened at, and your `ADMIN_TOKEN`.
3. `systemctl start portfolio-update`, then `journalctl -u portfolio-update` for what happened.
4. In Nest's dashboard, point the domain at the port in the settings (4321), then point the
   domain's DNS at your `hackclub.app` address.

Changes to `update.sh` or the unit files take effect when `install.sh` is run again.

