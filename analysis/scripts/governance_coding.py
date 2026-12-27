"""Manual coding of governance frameworks named in included studies (from column AR + full-text check).
Depth: E = implemented/evaluated or study run under it, D = designed for/claimed, M = mentioned only."""
import csv
from pathlib import Path

CODES = {
 7: {"HIPAA": "E", "GDPR": "M"}, 8: {"HIPAA": "E"}, 14: {"HIPAA": "M", "GDPR": "M"}, 24: {"HIPAA": "M", "GDPR": "M"},
 30: {"National privacy law": "E"}, 33: {"National privacy law": "E", "IRB / ethics committee": "E"},
 34: {"IRB / ethics committee": "E"},
 35: {"EU AI Act": "D", "GDPR": "D", "FDA": "M", "Other device regulators": "D", "Other AI ethics guidance": "M"},
 36: {"IRB / ethics committee": "E", "Declaration of Helsinki": "E"}, 37: {"IRB / ethics committee": "E", "Declaration of Helsinki": "E", "Reporting guidelines": "M"},
 40: {"IRB / ethics committee": "E"}, 42: {"HIPAA": "E", "IRB / ethics committee": "E"},
 44: {"IRB / ethics committee": "E", "Declaration of Helsinki": "E"}, 51: {"National privacy law": "M", "EU AI Act": "M"},
 56: {"HIPAA": "E", "IRB / ethics committee": "E"}, 59: {"EU AI Act": "M", "National privacy law": "E"}, 61: {"GDPR": "D"},
 62: {"IRB / ethics committee": "E", "Declaration of Helsinki": "E"}, 63: {"IRB / ethics committee": "E"}, 71: {"EU AI Act": "M"},
 77: {"WHO": "D", "Other AI ethics guidance": "D"}, 78: {"HIPAA": "E", "IRB / ethics committee": "E"},
 79: {"HIPAA": "D", "GDPR": "D", "EU AI Act": "D", "National privacy law": "D", "ISO/IEC": "D"},
 82: {"HIPAA": "M"}, 90: {"HIPAA": "E"}, 95: {"Reporting guidelines": "E"},
 128: {"IRB / ethics committee": "E", "Declaration of Helsinki": "E"}, 139: {"IRB / ethics committee": "E"},
 144: {"HIPAA": "D", "GDPR": "D"}, 148: {"HIPAA": "D", "GDPR": "D", "FDA": "M"}, 149: {"HIPAA": "D"},
 151: {"FDA": "D", "National privacy law": "D", "WHO": "D"}, 159: {"HIPAA": "M", "GDPR": "M", "EU AI Act": "M"},
 201: {"IRB / ethics committee": "E"},
 202: {"HIPAA": "D", "GDPR": "D", "EU AI Act": "D", "NIST AI RMF": "D", "ISO/IEC": "D", "WHO": "D", "FDA": "D", "Other device regulators": "D"},
 203: {"HIPAA": "E", "IRB / ethics committee": "E"},
 207: {"HIPAA": "E", "IRB / ethics committee": "E", "Reporting guidelines": "E"},
}
REGULATORY = {"HIPAA", "GDPR", "National privacy law", "EU AI Act", "NIST AI RMF", "ISO/IEC", "WHO",
              "Other AI ethics guidance", "FDA", "Other device regulators"}

if __name__ == "__main__":
    out = Path(__file__).with_name("governance_coding.csv")
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["S. No.", "Framework", "Depth"])
        for s, d in sorted(CODES.items()):
            for k, v in d.items(): w.writerow([s, k, v])
    print(out)
