#!/bin/sh
set -e

# Las llaves JWT llegan en base64 (JWT_*_PEM_B64) porque un PEM multilinea
# no es seguro de pasar en un .env de docker compose. Se decodifican aqui
# y se exportan como las variables que bootstrap.py realmente lee, para
# que las llaves sean estables entre reinicios (si no, cada arranque
# genera un keypair efimero nuevo y se invalidan todos los tokens vivos).
if [ -n "$JWT_PRIVATE_KEY_PEM_B64" ]; then
  export JWT_PRIVATE_KEY_PEM="$(printf '%s' "$JWT_PRIVATE_KEY_PEM_B64" | base64 -d)"
fi
if [ -n "$JWT_PUBLIC_KEY_PEM_B64" ]; then
  export JWT_PUBLIC_KEY_PEM="$(printf '%s' "$JWT_PUBLIC_KEY_PEM_B64" | base64 -d)"
fi

echo "[entrypoint] Ejecutando migraciones Alembic..."
alembic upgrade head

echo "[entrypoint] Iniciando API..."
exec uvicorn nomina.bootstrap:app --factory --host 0.0.0.0 --port 8000 --log-level info --workers "${UVICORN_WORKERS:-2}"
