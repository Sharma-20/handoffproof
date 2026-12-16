#!/bin/sh
set -eu
node start.mjs &
web_pid=$!
agent_pid=''
trap 'kill "$web_pid" ${agent_pid:+"$agent_pid"} 2>/dev/null || true' EXIT INT TERM
if [ "${HANDOFFPROOF_RUN_AGENT:-false}" = "true" ]; then
  .venv/bin/python agent/agent.py &
  agent_pid=$!
fi
wait "$web_pid"
