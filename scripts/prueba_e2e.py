"""Prueba de punta a punta contra la URL publicada: crea un usuario temporal en Cognito, entra por la web, revisa un
ejercicio con un error a propósito, comprueba la retroalimentación y el intento guardado, y borra el usuario.

Uso:  python scripts/prueba_e2e.py [--url https://main.<app>.amplifyapp.com/] [--capturas docs/capturas]
Credenciales AWS del entorno (para crear/borrar el usuario de prueba). Usa el Chromium de Playwright, invisible.
"""
import argparse
import json
import secrets
import sys
from pathlib import Path

import boto3
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
CODIGO = "n = int(input())\nsuma = 0\nfor i in range(n):\n    suma += i\nprint(suma)"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="https://main.dwsrpa9d8wnse.amplifyapp.com/")
    ap.add_argument("--capturas", default=str(RAIZ / "docs" / "capturas"))
    a = ap.parse_args()
    cap = Path(a.capturas)
    cap.mkdir(parents=True, exist_ok=True)

    o = json.loads((RAIZ / "amplify_outputs.json").read_text(encoding="utf-8"))
    pool = o["auth"]["user_pool_id"]
    idp = boto3.client("cognito-idp", region_name=o["auth"]["aws_region"])
    correo = f"e2e-{secrets.token_hex(4)}@example.com"
    clave = "Tt1!" + secrets.token_urlsafe(12)
    idp.admin_create_user(UserPoolId=pool, Username=correo, MessageAction="SUPPRESS",
                          UserAttributes=[{"Name": "email", "Value": correo}, {"Name": "email_verified", "Value": "true"}])
    idp.admin_set_user_password(UserPoolId=pool, Username=correo, Password=clave, Permanent=True)
    fallos = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(viewport={"width": 1280, "height": 900}, locale="es-CO")
            pg.goto(a.url, wait_until="networkidle")
            pg.screenshot(path=str(cap / "01-inicio-sesion.png"))
            pg.get_by_label("Correo electrónico").first.fill(correo) if pg.get_by_label("Correo electrónico").count() \
                else pg.locator('input[name="username"]').fill(correo)
            pg.locator('input[name="password"]').first.fill(clave)
            pg.locator('button[type="submit"]').first.click()
            pg.get_by_text("Tutor de Python").wait_for(timeout=30000)
            pg.get_by_text("Suma de 1 a n").wait_for(timeout=15000)
            pg.screenshot(path=str(cap / "02-ejercicios.png"), full_page=True)
            pg.get_by_text("Suma de 1 a n").click()
            pg.locator("textarea").fill(CODIGO)
            pg.get_by_role("button", name="Revisar mi código").click()
            pg.locator(".retro, .error").first.wait_for(timeout=60000)
            pg.screenshot(path=str(cap / "03-retroalimentacion.png"), full_page=True)
            if pg.locator(".error").count():
                fallos.append("error en la revisión: " + pg.locator(".error").inner_text())
            else:
                txt = pg.locator(".retro").inner_text()
                print("retro:", " ".join(txt.split())[:300])
                if "Resuelto" in txt:
                    fallos.append("dio por bueno un código con range(n)")
            pg.get_by_role("button", name="← Ejercicios").click()
            pg.get_by_text("mejor:").first.wait_for(timeout=15000)   # el intento quedó guardado en AppSync
            pg.screenshot(path=str(cap / "04-progreso.png"), full_page=True)
            pg.set_viewport_size({"width": 390, "height": 844})
            pg.screenshot(path=str(cap / "05-movil.png"), full_page=True)
            b.close()
    except Exception as e:  # noqa: BLE001
        fallos.append(f"{type(e).__name__}: {e}"[:400])
    finally:
        idp.admin_delete_user(UserPoolId=pool, Username=correo)
    print("FALLOS:" if fallos else "TODO PASA", *fallos, sep="\n  ")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
