"""Genera src/data/airports.json desde OurAirports (dominio publico).
Uso: python3 scripts/build_airports.py airports.csv runways.csv"""
import csv, json, re, sys

PAVED = re.compile(r"ASP|CON|PEM|BIT|PAV|TARMAC", re.I)
paved = set()
for r in csv.DictReader(open(sys.argv[2], encoding="utf-8")):
    if r["closed"] == "1" or not r["length_ft"]:
        continue
    if int(r["length_ft"]) >= 3000 and PAVED.search(r["surface"] or ""):
        paved.add(r["airport_ident"])

# Nombres cortos y alias de metropoli
OVERRIDES = {
    "MMJC": ("Atizapán", "Jorge Jiménez Cantú", "cdmx mexico city ciudad de mexico atizapan"),
    "MMTO": ("Toluca", "Adolfo López Mateos", "cdmx mexico city ciudad de mexico"),
    "MMSM": ("Santa Lucía", "Felipe Ángeles", "cdmx mexico city ciudad de mexico aifa zumpango"),
    "MMMX": ("CDMX", "Benito Juárez", "mexico city ciudad de mexico aicm"),
    "MMAS": ("Aguascalientes", "Jesús Terán Peredo", ""),
    "MMQT": ("Querétaro", "Intercontinental de Querétaro", ""),
    "MMMY": ("Monterrey", "Mariano Escobedo", "apodaca"),
    "KSAT": ("San Antonio", "San Antonio International", ""),
}
out = []
for r in csv.DictReader(open(sys.argv[1], encoding="utf-8")):
    if r["iso_country"] not in ("MX", "US") or r["ident"] not in paved:
        continue
    if r["type"] not in ("small_airport", "medium_airport", "large_airport"):
        continue
    code = (r["icao_code"] or r["gps_code"] or "").upper()
    if not re.fullmatch(r"[KMP][A-Z]{3}", code):
        continue
    city, name, alias = OVERRIDES.get(code, (r["municipality"] or r["name"], r["name"], ""))
    name = re.sub(r"\s+(International |Regional |Municipal |National )?Airport$", lambda m: (" " + m.group(1).strip()) if m.group(1) else "", name)
    iata = r["iata_code"]
    rank = {"large_airport": 0, "medium_airport": 1, "small_airport": 2}[r["type"]]
    out.append([code, city, name, r["iso_region"].split("-")[1], r["iso_country"], " ".join(x for x in (iata.lower(), alias) if x), rank])
out.sort(key=lambda a: (a[4] != "MX", a[6], a[1]))
missing = set(OVERRIDES) - {a[0] for a in out}
assert not missing, f"Faltan aeropuertos clave: {missing}"
json.dump(out, open("src/data/airports.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "aeropuertos;", sum(a[4] == "MX" for a in out), "en MX")
