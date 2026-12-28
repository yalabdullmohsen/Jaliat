#!/usr/bin/env python3
"""حزمة تثبيت الجسر jaliyat-copilot.zip من مجلد bridge (اختبار bridge-hmac يفحص تطابقهما)"""
import os, zipfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(R, "bridge"); T = os.path.join(R, "jaliyat-copilot.zip")
with zipfile.ZipFile(T, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(os.listdir(D)):
        i = zipfile.ZipInfo("jaliyat-copilot/" + f, (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
        z.writestr(i, open(os.path.join(D, f), "rb").read())
