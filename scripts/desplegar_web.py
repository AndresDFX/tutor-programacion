"""Publica `dist/` en Amplify Hosting (despliegue manual, sin conectar el repo).

Uso:  npm run build && python scripts/desplegar_web.py --app-id <id> [--rama main]
Credenciales: las del entorno (AWS_PROFILE o AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY). Nunca se guardan aquí.
Si hay un despliegue colgado en PENDING lo cancela antes (Amplify solo admite uno a la vez).
"""
import argparse
import io
import sys
import time
import urllib.request
import zipfile
from pathlib import Path

import boto3

RAIZ = Path(__file__).resolve().parent.parent


def zip_dist() -> bytes:
    dist = RAIZ / "dist"
    if not (dist / "index.html").exists():
        sys.exit("No hay dist/index.html: ejecuta `npm run build` primero.")
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for f in dist.rglob("*"):
            if f.is_file():
                z.write(f, f.relative_to(dist).as_posix())
    return buf.getvalue()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--app-id", required=True)
    ap.add_argument("--rama", default="main")
    ap.add_argument("--region", default="us-east-1")
    a = ap.parse_args()
    amp = boto3.client("amplify", region_name=a.region)

    for j in amp.list_jobs(appId=a.app_id, branchName=a.rama, maxResults=5)["jobSummaries"]:
        if j["status"] in ("PENDING", "RUNNING"):
            print("cancelo el despliegue colgado", j["jobId"])
            amp.stop_job(appId=a.app_id, branchName=a.rama, jobId=j["jobId"])
            time.sleep(3)

    datos = zip_dist()
    d = amp.create_deployment(appId=a.app_id, branchName=a.rama)
    req = urllib.request.Request(d["zipUploadUrl"], data=datos, method="PUT",
                                 headers={"Content-Type": "application/zip"})
    with urllib.request.urlopen(req, timeout=120) as r:
        print("subida", r.status, len(datos) // 1024, "KB")
    amp.start_deployment(appId=a.app_id, branchName=a.rama, jobId=d["jobId"])

    for _ in range(60):
        estado = amp.get_job(appId=a.app_id, branchName=a.rama, jobId=d["jobId"])["job"]["summary"]["status"]
        if estado not in ("PENDING", "RUNNING"):
            break
        time.sleep(5)
    print("despliegue", d["jobId"], estado)
    dominio = amp.get_app(appId=a.app_id)["app"]["defaultDomain"]
    url = f"https://{a.rama}.{dominio}/"
    try:
        with urllib.request.urlopen(url, timeout=30) as r:
            print("web", url, r.status)
    except Exception as e:  # noqa: BLE001
        print("web", url, "NO responde:", e)
        return 1
    return 0 if estado == "SUCCEED" else 1


if __name__ == "__main__":
    sys.exit(main())
