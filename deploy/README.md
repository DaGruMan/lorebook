# Lorebook on a server

For an Ubuntu server with nginx and certbot. Blood isn't needed there: build on another Linux machine with
`./build.sh`, then copy `lorebook`, `web/` and `deploy/` over together and run:

```
sudo deploy/install.sh lorebook.example.com
```

The address must already point at the server. The first run makes up a password and leaves it in
`/root/lorebook-login.txt`. Running it again updates the program and keeps the campaign and the password.
`deploy/remove.sh` takes it all out again and leaves the campaign in `/var/lib/lorebook`.

Blood is very young, so nothing here trusts it:

- nginx asks for the password and handles HTTPS. Lorebook never sees the password.
- Lorebook runs as its own user, in a network with nothing else in it. It can't reach the internet, a database or
  another site. A small systemd service passes nginx's requests in.
- It sees only its own folder, can write only to the campaign, and has limits on memory and processor time.
- The demo at `/demo/` is the one part with no password. nginx serves it as plain files, so visitors never reach the
  Lorebook program, and its pages aren't allowed to ask for anything outside `/demo/`. To leave it out, delete the
  `/demo` blocks in the nginx file.
- Claude is switched off. Copy prompt still works.

Backups are the daily copies in `/var/lib/lorebook/backups`, on the same disk. Nothing copies them elsewhere.

## Going live on every merge

`.github/workflows/deploy.yml` tests each pull request, and installs each merge to `main`. It needs a key that can do
only that. Make one with `ssh-keygen -t ed25519 -N "" -C github-actions-deploy-lorebook`, then on the server run:

```
sudo deploy/setup-deploys.sh lorebook.example.com "ssh-ed25519 AAAA... github-actions-deploy-lorebook"
```

In the repository's settings, make an environment called `live` that only `main` may use, with the secrets
`DEPLOY_SSH_KEY` (the private key), `DEPLOY_KNOWN_HOSTS`, `DEPLOY_TARGET` (`root@server`) and `DEPLOY_HOST` (the web
address). Pull requests never see them.

- The key runs `receive.sh` and nothing else. It takes the program and the page's files, and refuses anything more.
- Each deploy copies the notes to `/root/lorebook-backups` first and keeps the last ten copies. If the install fails,
  the version before it goes back.
- The server's own settings never come from GitHub. When `install.sh`, `receive.sh`, `setup-deploys.sh`, `nginx.conf` or a
  systemd file changes, the deploy stops and says so until someone runs `setup-deploys.sh` on the server again.
