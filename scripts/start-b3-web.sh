#!/bin/sh
node /opt/b3-maps.mjs &
exec nginx -g 'daemon off;'
