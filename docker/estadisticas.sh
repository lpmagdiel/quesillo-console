#!/bin/sh
# Started by the nginx image before nginx (/docker-entrypoint.d/): runs the visit-statistics server
# (server/estadisticas.mjs) in the background, as the unprivileged nginx user, and starts it again
# if it ever stops. The counts are kept in /data: mount a volume there so they survive deploys.
mkdir -p /data && chown nginx:nginx /data
(
    while true; do
        su -s /bin/sh nginx -c 'DATA_DIR=/data GEO_DB=/opt/estadisticas/geo/dbip-country.mmdb exec node /opt/estadisticas/estadisticas.mjs'
        echo "[estadisticas] se detuvo; vuelve a arrancar en 3 s" >&2
        sleep 3
    done
) &
