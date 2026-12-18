#!/usr/bin/env bash
# Prepara el proyecto Supabase de FARRACH PERFORMANCE.
# Uso: PROJECT_REF=abcd1234 ./supabase/scripts/setup.sh
# Requiere: Supabase CLI logueada (supabase login). NO guarda claves en el repositorio.
set -euo pipefail
: "${PROJECT_REF:?Define PROJECT_REF (Settings → General → Reference ID)}"
cd "$(dirname "$0")/../.."

supabase link --project-ref "$PROJECT_REF"
supabase db push                       # migraciones 0001–0005 en orden
supabase functions deploy admin-create-client
supabase functions deploy admin-delete-account
supabase functions deploy send-push --no-verify-jwt

echo
echo "Siguientes pasos manuales (no se pueden automatizar sin tu cuenta):"
echo "  1. Crear el secreto del webhook:  supabase secrets set PUSH_WEBHOOK_SECRET=<valor-largo-aleatorio>"
echo "  2. Crear tu usuario admin en Authentication → Users (contraseña solo tuya)."
echo "  3. En el editor SQL:  select public.grant_admin('tu-correo@dominio.com');"
echo "  4. Database → Webhooks: tabla notifications, INSERT, Edge Function send-push, cabecera x-webhook-secret."
echo "  5. Copiar URL y clave anon (publishable) a los .env de cada app."
