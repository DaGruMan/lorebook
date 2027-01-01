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
- Claude is switched off. Copy prompt still works.

Backups are the daily copies in `/var/lib/lorebook/backups`, on the same disk. Nothing copies them elsewhere.
