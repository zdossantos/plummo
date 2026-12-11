#!/usr/bin/env bash
set -euo pipefail

if [[ "${RELEASE_CREATED:-false}" != true ]]; then
    echo 'No new release; skipping deployment.'
    exit 0
fi

if [[ "${COOLIFY_API_URL:-}" != https://coolify.zdossantos.fr/api/v1 ]]; then
    echo 'Use the intended HTTPS Coolify API URL.' >&2
    exit 1
fi
: "${COOLIFY_APPLICATION_UUID:?COOLIFY_APPLICATION_UUID is required}"
: "${COOLIFY_TOKEN:?COOLIFY_TOKEN is required}"
if [[ ! "$COOLIFY_APPLICATION_UUID" =~ ^[a-zA-Z0-9_-]+$ ]]; then
    echo 'Invalid Coolify application UUID.' >&2
    exit 1
fi

if [[ ! "${APP_IMAGE:-}" =~ ^ghcr\.io/zdossantos/plummo@sha256:[a-f0-9]{64}$ ]]; then
    echo 'A published GHCR image digest is required.' >&2
    exit 1
fi
if [[ ! "${RELEASE_SHA:-}" =~ ^[a-f0-9]{40}$ ]]; then
    echo 'An exact release commit is required.' >&2
    exit 1
fi

poll_attempts="${COOLIFY_POLL_ATTEMPTS:-90}"
poll_interval="${COOLIFY_POLL_INTERVAL:-10}"
[[ "$poll_attempts" =~ ^[0-9]+$ && "$poll_attempts" -ge 1 && "$poll_attempts" -le 120 ]]
[[ "$poll_interval" =~ ^[0-9]+$ && "$poll_interval" -le 30 ]]

response_file="$(mktemp)"
trap 'rm -f "$response_file"' EXIT
api_url="${COOLIFY_API_URL%/}"

# Discard API response bodies, which can contain runtime configuration.
# Do not retry mutations automatically: a timeout may hide a successful request.
request() {
    curl --fail --silent --show-error --connect-timeout 10 --max-time 60 \
        --request "$1" "$api_url/$2" \
        --header "Authorization: Bearer $COOLIFY_TOKEN" \
        --header 'Content-Type: application/json' \
        --data "$3" --output "$response_file"
}

# Coolify also interpolates Compose during its preparation/build phase.
# This public reference must be available there even without build services.
request PATCH "applications/$COOLIFY_APPLICATION_UUID/envs/bulk" \
    "$(jq -nc --arg image "$APP_IMAGE" '{data: [{key: "APP_IMAGE", value: $image,
        is_preview: false, is_literal: true, is_buildtime: true, is_runtime: true}]}')"

# Pin the Compose file and clear the legacy hook. Compose starts the app only
# after its one-shot migration service exits successfully.
request PATCH "applications/$COOLIFY_APPLICATION_UUID" \
    "$(jq -nc --arg sha "$RELEASE_SHA" \
        '{git_commit_sha: $sha, post_deployment_command: ""}')"

request POST deploy \
    "$(jq -nc --arg uuid "$COOLIFY_APPLICATION_UUID" '{uuid: $uuid, force: false}')"

jq -e --arg uuid "$COOLIFY_APPLICATION_UUID" \
    '.deployments | any(.resource_uuid == $uuid and (.deployment_uuid | type == "string" and length > 0))' \
    "$response_file" >/dev/null
deployment_uuid="$(jq -er --arg uuid "$COOLIFY_APPLICATION_UUID" \
    '.deployments[] | select(.resource_uuid == $uuid) | .deployment_uuid' "$response_file")"
[[ "$deployment_uuid" =~ ^[a-zA-Z0-9_-]+$ ]]

for ((attempt = 1; attempt <= poll_attempts; attempt++)); do
    curl --fail --silent --show-error --connect-timeout 10 --max-time 60 \
        --request GET "$api_url/deployments/$deployment_uuid" \
        --header "Authorization: Bearer $COOLIFY_TOKEN" --output "$response_file"
    jq -e --arg uuid "$deployment_uuid" '.deployment_uuid == $uuid' "$response_file" >/dev/null
    status="$(jq -er '.status' "$response_file")"
    case "$status" in
        failed|cancelled-by-user)
            echo 'Coolify deployment failed or was cancelled.' >&2
            exit 1
            ;;
        queued|in_progress) ;;
        finished)
            jq -e --arg sha "$RELEASE_SHA" '.commit == $sha' "$response_file" >/dev/null
            echo 'Coolify completed the Compose deployment of the exact release.'
            exit 0
            ;;
        *) echo 'Unexpected Coolify deployment status.' >&2; exit 1 ;;
    esac
    if ((attempt < poll_attempts)); then sleep "$poll_interval"; fi
done
echo 'Timed out waiting for the Compose deployment. Inspect Coolify; do not retry deployment blindly.' >&2
exit 1
