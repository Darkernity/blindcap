"""Check this video's local sources. --live also reads the seven filmed receipts.
No SDK, wallet or signing required. For signature checks use repo/scripts/verify.mjs.
"""
import argparse
import csv
import json
import hashlib
import urllib.request
from pathlib import Path

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--live", action="store_true", help="also compare Testnet RPC and Horizon")
live = parser.parse_args().live
target = "CDAO2KDEYSRAPAAP7INM5KOK2V5EGJGNIALI477CLB45YWUGQQUTA5LH"
rpc = "https://soroban-testnet.stellar.org"
horizon = "https://horizon-testnet.stellar.org/transactions/"


def check(value, msg):
    if not value:
        raise SystemExit("Mismatch: " + msg)


def read(name):
    return json.loads((root / (name + ".json")).read_text(encoding="utf8"))


def query(url, data=None):
    body = None if data is None else json.dumps(data).encode()
    request = urllib.request.Request(url, body, {"Content-Type": "application/json", "User-Agent": "BlindCap-Readback/1.0"})
    with urllib.request.urlopen(request, timeout=25) as reply:
        return json.load(reply)


for item in (root / "SHA256SUMS").read_text().splitlines():
    digest, name = item.split("  ", 1)
    check(Path(name).name == name, "manifest filename")
    check(hashlib.sha256((root / name).read_bytes()).hexdigest() == digest, name)

values = read("disclosed-values")
check(values["token"] == target, "target")
check(read("network")["response"]["result"]["passphrase"] ==
      "Test SDF Network ; September 2015", "network")
with (root / "tx-hashes.tsv").open(encoding="utf8") as f:
    txs = list(csv.DictReader(f, delimiter="\t"))
log = (root / "live-readback.log").read_text().splitlines()
check(len(txs) == len({r["hash"] for r in txs}) == 44, "run length")
check(["\t".join(r[k] for k in ("stage", "step", "hash", "ledger", "status"))
       for r in txs] == log[:-1], "recorded log")
check(log[-1].startswith("PASS 44 transactions, 32 archived simulations"), "verification")
check(all(r["status"] == "SUCCESS" for r in txs), "transaction status")
pays = {r["hash"] for r in txs if r["step"] in ("pay", "pay_exact")}
check(len(pays) == 6, "payments")
print("44 recorded successes, including setup and 6 payments. 32 simulation checks separate.")

for name in ("deploy-token", "b-set_mandate", "b-set_spender", "b-pay",
             "b-revoke_spender", "b-reopen-pay", "boundary-pay_exact"):
    data = read(name)
    r = data["response"]["result"]
    row, = [x for x in txs if x["stage"] + "-" + x["step"] == name]
    h = row["hash"]
    check(r["txHash"] == h == data["request"]["params"]["hash"], name + " hash")
    check(r["ledger"] == int(row["ledger"]) and r["status"] == "SUCCESS", name)
    if live:
        rpc_tx = query(rpc, dict(jsonrpc="2.0", id=1, method="getTransaction",
                                 params={"hash": h}))["result"]
        check(all(rpc_tx.get(k) == r[k] for k in
                  ("txHash", "ledger", "status", "envelopeXdr", "resultXdr")), "RPC " + name)
        hor = query(horizon + h)
        check(hor["successful"] and hor["ledger"] == r["ledger"] and hor["hash"] == h,
              "Horizon " + name)
    print(name, r["ledger"], h, "RPC+Horizon OK" if live else "archive OK")

phases = values["phases"]
seen = set()
for stage, phase in phases.items():
    seen.add(phase["transferHash"])
    check(phase["channelsAgree"] and phase["recipientDelta"] == phase["paid"], stage)
    check(int(phase["cap"]) == int(phase["paid"]) + int(phase["remaining"]), stage)
    check(phase["finalPolicy"]["value"] is None, stage + " revoke")
    if stage == "boundary":
        local, exact = phase["local"], phase["exact"]
        check(int(local["attempt"]) == int(phase["remaining"]) + 1 and
              local["layer"] == "local-witness" and local["hash"] is None, "SDK boundary")
        check(exact["paid"] == phase["remaining"] and exact["remaining"] == "0" and
              exact["channelsAgree"] and phase["returnedOnRevoke"] == "0", "exact payment")
        seen.add(exact["transferHash"])
    else:
        check(phase["remaining"] == phase["returnedOnRevoke"], "return " + stage)
check(seen == pays, "payment set")
for key, other, height in (("b", "b-reopen", 6483041), ("b-reopen", "b", 6483053)):
    p, rev = phases[key], phases[other]
    denial = p["denied"]
    check([denial["recipient"]] == rev["listed"] != p["listed"], key + " list reversal")
    check(denial["attempt"] == p["paid"] == rev["paid"] and p["cap"] == rev["cap"], key)
    sim = read("archive-" + key + "-denied")["response"]["result"]
    check(sim["latestLedger"] == height and "#3702" in sim["error"] and
          denial["rejection"]["hash"] is None and denial["stateUnchanged"], key + " simulation")
    print(key, "archived simulation", height, "#3702 | no broadcast")
check("#3504" in read("archive-b-post-revoke")["response"]["result"]["error"], "retry")
now = read("mandate-now")["response"]["result"]
check(now["latestLedger"] == 6488591 and now["results"][0]["xdr"] == "AAAAAQ==", "recorded None")
replay = values["replay"]
check(sum(map(int, replay["balances"].values())) == int(replay["total"]) == 200000000,
      "disclosed balances")
print("PASS | Disclosed arithmetic checked. No decryption or new transaction.")
