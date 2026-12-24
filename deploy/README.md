# Oh Hell on a Raspberry Pi

Needs Docker with the compose plugin (`docker compose version`).

## Getting the code there

On the PC, in the repository, with your own user name and address for the Pi:

    git -c core.autocrlf=false archive --prefix=oh-hell-web/ -o oh-hell-web.tar.gz HEAD
    scp oh-hell-web.tar.gz pi@192.168.1.33:

On the Pi:

    tar xzf oh-hell-web.tar.gz

The same steps bring over a newer version later.

## At home only

    cd oh-hell-web/deploy
    docker compose -f home.yaml up -d --build

The game is on `http://<address of the Pi>:8777` for everybody in the home network. If that port is taken, change the first number in `home.yaml`. A warning that memory limits are not supported is harmless.

    docker compose -f home.yaml logs -f    # what is going on
    docker compose -f home.yaml down       # stop it; running games are kept

Without HTTPS, browsers only offer WebGL. The game looks slightly plainer than with WebGPU and plays the same.

# On the internet

Two containers: the game, and a Tailscale tunnel that gives it a public HTTPS address. No router ports are opened. The tunnel leads to the game and to nothing else on the Pi or in the house. If the home version is running, stop it first with `docker compose -f home.yaml down`.

## Once, in the Tailscale admin console

1. Create a free account at https://tailscale.com and open https://login.tailscale.com/admin.
2. **DNS**: turn on MagicDNS and HTTPS certificates. The tailnet name shown there (`something.ts.net`) becomes part of the public address. It can be changed to a nicer random one on that page.
3. **Access controls**: check that the policy has this entry, and add it if not:

       "nodeAttrs": [{ "target": ["autogroup:member"], "attr": ["funnel"] }]

4. **Settings, Keys**: generate an auth key. One use is enough. Leave tags off.

## On the Pi

With the code there:

    cd oh-hell-web/deploy
    echo "TS_AUTHKEY=tskey-auth-..." > .env
    chmod 600 .env
    docker compose up -d --build

The game is then on `https://ohhell.<tailnet name>.ts.net`. The first visit can take a minute while the certificate is issued, and the public address can take some minutes to become known.

Once it works, the key in `.env` is no longer needed. In the admin console, turn off key expiry for the machine `ohhell`, or the tunnel stops after some months.

## Afterwards

    docker compose logs -f          # what is going on
    docker compose up -d --build    # after an update of the code; running games are kept
    docker compose stop tunnel      # off the internet, right away
    docker compose down             # stop everything

Running games are kept in a volume, so a restart only interrupts them for a moment. Games nobody has visited for two days are deleted.
