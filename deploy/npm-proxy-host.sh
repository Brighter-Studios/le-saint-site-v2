#!/usr/bin/env bash
# Creates the brighter-builds.com proxy host (+ Let's Encrypt) in Nginx Proxy Manager via its API.
# Run on the homelab once the Cloudflare DNS records point at the server (DNS only).
#   NPM_EMAIL=... NPM_PASSWORD=... LE_EMAIL=... ./deploy/npm-proxy-host.sh
set -euo pipefail
API="${NPM_API:-http://127.0.0.1:81/api}"
: "${NPM_EMAIL:?NPM login e-mail}" "${NPM_PASSWORD:?NPM password}" "${LE_EMAIL:?e-mail for LetsEncrypt}"

for d in brighter-builds.com www.brighter-builds.com; do
  ip=$(dig +short @1.1.1.1 "$d" A | tail -1)
  [ "$ip" = "82.65.48.245" ] || { echo "$d résout vers '$ip' au lieu de 82.65.48.245 (DNS only ?). Attends la propagation."; exit 1; }
done

TOKEN=$(jq -n --arg i "$NPM_EMAIL" --arg s "$NPM_PASSWORD" '{identity:$i, secret:$s}' |
  curl -fsS -H 'Content-Type: application/json' -d @- "$API/tokens" | jq -r .token)

if curl -fsS -H "Authorization: Bearer $TOKEN" "$API/nginx/proxy-hosts" |
  jq -e '.[] | select(.domain_names | index("brighter-builds.com"))' >/dev/null; then
  echo "Un hôte brighter-builds.com existe déjà dans NPM : rien à faire."; exit 0
fi

jq -n --arg le "$LE_EMAIL" '{
  domain_names: ["brighter-builds.com", "www.brighter-builds.com"],
  forward_scheme: "http", forward_host: "192.168.1.200", forward_port: 8091,
  certificate_id: "new", ssl_forced: true, http2_support: true, hsts_enabled: false, hsts_subdomains: false,
  block_exploits: true, allow_websocket_upgrade: false, caching_enabled: false, access_list_id: 0,
  advanced_config: "proxy_buffering off;\nproxy_read_timeout 1h;",
  locations: [], meta: { letsencrypt_agree: true, letsencrypt_email: $le, dns_challenge: false }
}' | curl -fsS -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d @- "$API/nginx/proxy-hosts" |
  jq '{id, domain_names, certificate_id, enabled}'

sleep 3
curl -s -o /dev/null -w 'https://brighter-builds.com → %{http_code}\n' https://brighter-builds.com/
curl -s -o /dev/null -w 'https://brighter-builds.com/api/advent/health → %{http_code}\n' https://brighter-builds.com/api/advent/health
