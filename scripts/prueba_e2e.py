"""Prueba de punta a punta: docente + estudiante, en un navegador invisible (Chromium de Playwright).

  1. La docente se registra, elige «Docente», crea un grupo y lee su código.
  2. El estudiante se registra, se une con el código y revisa un ejercicio con un error a propósito (Bedrock).
  3. La docente ve al estudiante en la matriz con su puntaje y abre el detalle (código + retroalimentación).
  4. (RLS: scripts/check-rls.mjs.)
  5. Borra los dos usuarios de prueba (pase o falle).

Uso:
  local:   python scripts/prueba_e2e.py --url http://localhost:3002 --local
  preview: python scripts/prueba_e2e.py --url <Visit: URL> --env preview
Necesita la CLI v2 (`aws amplifygen3`) en AWS_CLI o en el PATH. Nunca contra production: crea usuarios.
Nunca con las cuentas demo (*@demo.tutor-programacion.example): crea las suyas y no gasta el cupo del evaluador.
"""
import argparse
import json
import os
import secrets
import subprocess
import sys
import urllib.request
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
AWS = os.environ.get("AWS_CLI", "aws")
CODIGO = "n = int(input())\nsuma = 0\nfor i in range(n):\n    suma += i\nprint(suma)"


def registrar(pg: Page, url: str, nombre: str, correo: str, clave: str, rol: str) -> None:
    pg.goto(url, wait_until="networkidle")
    pg.get_by_role("button", name="¿No tienes cuenta? Regístrate").click()
    pg.get_by_label("Nombre").fill(nombre)
    pg.get_by_label("Correo").fill(correo)
    pg.get_by_label("Contraseña").fill(clave)
    pg.get_by_role("button", name="Crear cuenta").click()
    pg.get_by_label("¿Cómo te llamas?").fill(nombre)
    pg.get_by_label("Docente" if rol == "docente" else "Estudiante", exact=False).first.check()
    pg.get_by_role("button", name="Empezar").click()


def api(base: str, key: str, ruta: str, token: str | None = None, metodo="GET", cuerpo=None):
    h = {"apikey": key, "content-type": "application/json", "origin": base}
    if token:
        h["authorization"] = f"Bearer {token}"
    req = urllib.request.Request(base + ruta, method=metodo, headers=h,
                                 data=json.dumps(cuerpo).encode() if cuerpo is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:200]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--local", action="store_true")
    g.add_argument("--env")
    ap.add_argument("--backend-url", default="http://localhost:3001")
    ap.add_argument("--key", default="hpk_v1.local")
    ap.add_argument("--capturas", default=str(RAIZ / "docs" / "capturas"))
    a = ap.parse_args()
    if a.env == "production":
        sys.exit("No: esta prueba crea usuarios. Solo local o preview.")
    cap = Path(a.capturas)
    cap.mkdir(parents=True, exist_ok=True)
    sufijo = secrets.token_hex(3)
    docente = (f"Docente Prueba {sufijo}", f"e2e-doc-{sufijo}@example.com")
    estudiante = (f"Estudiante Prueba {sufijo}", f"e2e-est-{sufijo}@example.com")
    clave = "Tt1!" + secrets.token_urlsafe(14)
    assert not any("demo.tutor-programacion.example" in c for _, c in (docente, estudiante)), "nunca las cuentas demo"
    fallos: list[str] = []

    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            # 1. Docente
            cd = b.new_context(viewport={"width": 1280, "height": 900}, locale="es-CO")
            d = cd.new_page()
            registrar(d, a.url, *docente, clave, "docente")
            d.get_by_placeholder("Nombre del grupo nuevo").fill("Programación I - grupo 1")
            d.get_by_role("button", name="Crear grupo").click()
            d.locator(".codigo-grupo b").wait_for(timeout=20000)
            codigo = d.locator(".codigo-grupo b").inner_text().strip()
            print("código del grupo:", codigo)
            d.screenshot(path=str(cap / "10-docente-grupo-vacio.png"), full_page=True)

            # 2. Estudiante
            ce = b.new_context(viewport={"width": 1280, "height": 900}, locale="es-CO")
            e = ce.new_page()
            registrar(e, a.url, *estudiante, clave, "estudiante")
            e.get_by_label("Código del grupo").fill(codigo)
            e.get_by_role("button", name="Unirme").click()
            e.get_by_text("Te uniste a").wait_for(timeout=20000)
            e.screenshot(path=str(cap / "02-ejercicios.png"), full_page=True)
            e.get_by_text("Suma de 1 a n").click()
            e.locator(".cm-content").fill(CODIGO)
            e.get_by_role("button", name="Revisar mi código").click()
            e.locator(".retro, .error").first.wait_for(timeout=90000)
            e.screenshot(path=str(cap / "03-retroalimentacion.png"), full_page=True)
            if e.locator(".error").count():
                fallos.append("revisión con error: " + e.locator(".error").inner_text())
            elif "Resuelto" in e.locator(".retro").inner_text():
                fallos.append("dio por bueno range(n)")
            e.set_viewport_size({"width": 390, "height": 844})
            e.screenshot(path=str(cap / "05-movil.png"), full_page=True)

            # 3. Panel docente
            d.reload(wait_until="networkidle")
            celda = d.locator(".celda").first
            celda.wait_for(timeout=20000)
            if estudiante[0] not in d.locator("table.matriz").inner_text():
                fallos.append("el estudiante no aparece en la matriz del docente")
            celda.click()
            d.locator(".detalle pre.codigo").wait_for(timeout=10000)
            if "range(n)" not in d.locator(".detalle").inner_text():
                fallos.append("el detalle no muestra el código del estudiante")
            d.screenshot(path=str(cap / "11-panel-docente.png"), full_page=True)

            # 4. Las políticas RLS se prueban aparte con usuarios reales: scripts/check-rls.mjs
            b.close()
    except Exception as ex:  # noqa: BLE001
        fallos.append(f"{type(ex).__name__}: {ex}"[:500])
    finally:
        for _, correo in (docente, estudiante):
            cmd = [AWS, "amplifygen3"] + (["local", "backend"] if a.local else ["backend"]) + ["user", "delete"]
            cmd += (["--env", a.env] if a.env else []) + ["--email", correo, "--yes"]
            r = subprocess.run(cmd, capture_output=True, text=True, cwd=RAIZ)
            print("borrado", correo, "ok" if r.returncode == 0 else ("FALLÓ: " + r.stderr[-200:]))
    print("FALLOS:" if fallos else "TODO PASA", *fallos, sep="\n  ")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
