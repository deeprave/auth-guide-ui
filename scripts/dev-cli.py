"""Run the development CLI with the selected provider's public CA."""

import json
import runpy
import ssl
import sys
from pathlib import Path

import truststore

certificate_path = Path(sys.argv.pop(1))
metadata = json.loads(certificate_path.read_text(encoding="utf-8"))
ca_certificate = metadata["ca"]["certificate_pem"]


def provider_context(protocol: int) -> ssl.SSLContext:
    context = ssl.SSLContext(protocol)
    context.load_default_certs()
    context.load_verify_locations(cadata=ca_certificate)
    return context


truststore.SSLContext = provider_context
runpy.run_module("auth_guide", run_name="__main__")
