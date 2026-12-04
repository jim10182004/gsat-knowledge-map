# 用法：python -I tests/phase0_api_test.py <專案路徑> [伺服器網址]
# 只能對「測試用」伺服器跑（會建立匿名玩家並寫入作答紀錄），不要對正式網站或正式資料庫執行。
"""第 0 階段 API 權限測試（只打測試伺服器 8766，資料庫是副本）。"""
import json, sys, urllib.request, urllib.error, pathlib
sys.stdout.reconfigure(encoding="utf-8")
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8766"
PROJECT = pathlib.Path(sys.argv[1])
G = "soc-hist-tw"
quiz = {k: v for k, v in json.loads((PROJECT / "data/quizzes" / f"{G}.json").read_text(encoding="utf-8")).items() if not k.startswith("_")}
node = next(iter(quiz)); qs = quiz[node]
results = []
def call(method, path, body=None, headers=None):
    req = urllib.request.Request(BASE + path, method=method, headers={"Content-Type": "application/json", **(headers or {})},
                                 data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")
def check(name, ok, detail=""):
    results.append((name, bool(ok))); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail and not ok else ""))
def key(p): return {"X-Player-Key": p["student_no"]}
def me(p): return {"X-Player-Id": str(p["id"]), "X-Player-Key": p["student_no"]}

A = call("POST", "/api/players", {})[1]; B = call("POST", "/api/players", {})[1]
wrong = lambda q: (q["answer"] + 1) % len(q["options"])
# 作答權限
st, _ = call("POST", "/api/attempts", {"student": A["id"], "graph": G, "node": node, "question": qs[0]["id"], "choice": wrong(qs[0])}, key(A))
check("本人帶金鑰可以作答", st == 200, st)
st, _ = call("POST", "/api/attempts", {"student": A["id"], "graph": G, "node": node, "question": qs[0]["id"], "choice": 0})
check("沒帶金鑰不能替別人作答（403）", st == 403, st)
st, _ = call("POST", "/api/attempts", {"student": A["id"], "graph": G, "node": node, "question": qs[0]["id"], "choice": 0}, key(B))
check("拿別人的金鑰不能冒用作答（403）", st == 403, st)
for q in qs[1:]:   # A 把這個節點其他題目答完（第一題首答錯、其餘首答對）
    call("POST", "/api/attempts", {"student": A["id"], "graph": G, "node": node, "question": q["id"], "choice": q["answer"]}, key(A))
call("POST", "/api/attempts", {"student": A["id"], "graph": G, "node": node, "question": qs[0]["id"], "choice": qs[0]["answer"]}, key(A))
# 個人紀錄
for kind in ("progress", "review"):
    st, _ = call("GET", f"/api/students/{A['id']}/{kind}/{G}")
    check(f"沒帶金鑰讀不到別人的 {kind}（403）", st == 403, st)
    st, _ = call("GET", f"/api/students/{A['id']}/{kind}/{G}", headers=key(B))
    check(f"B 讀不到 A 的 {kind}（403）", st == 403, st)
    st, d = call("GET", f"/api/students/{A['id']}/{kind}/{G}", headers=key(A))
    check(f"A 讀得到自己的 {kind}", st == 200 and d, st)
# 公開地圖
st, pub = call("GET", f"/api/public/progress/{G}?dept=%E5%85%A8%E7%AB%99")
txt = json.dumps(pub, ensure_ascii=False)
check("公開地圖：沒有 mine（沒驗證就沒有個人資料）", "mine" not in pub)
check("公開地圖：不含學號／姓名", "student_no" not in txt and "nickname" not in txt and A["student_no"] not in txt)
check("公開地圖：其他人沒有完成清單", all("done" not in s for s in pub["students"]))
check("公開地圖：代號不是資料庫 id", all(s["id"] not in (A["id"], B["id"]) for s in pub["students"]))
check("公開地圖：作答動態不含學生代號", all("student" not in e and "question" not in e for e in pub["events"]))
check("公開地圖：節點只有完成人數（無名單）", all("done" not in n and "questions" not in n for n in pub["nodes"].values()))
nd = pub["nodes"][node]
check("全站統計：少於 3 人時不公開首答（class=null）", nd["class"] is None and nd["has_answers"] is True, nd)
st, legacy = call("GET", f"/api/public/progress/{G}?dept=%E5%85%A8%E7%AB%99&me={A['id']}")
check("舊的 ?me= 參數無法冒充本人", "mine" not in legacy and not any(s["me"] for s in legacy["students"]))
st, mine = call("GET", f"/api/public/progress/{G}?dept=%E5%85%A8%E7%AB%99", headers=me(A))
mrow = [s for s in mine["students"] if s["me"]]
check("本人驗證後：只有自己那一筆標為 me 且有 done", len(mrow) == 1 and "done" in mrow[0] and sum("done" in s for s in mine["students"]) == 1)
mn = mine["mine"].get(node, {})
check("本人驗證後：首答統計正確（首答 N 題、答對 N-1）", mn.get("answered") == len(qs) and mn.get("first_correct") == len(qs) - 1, mn)
check("我的錯題：列出答錯的題目、已訂正、不含正解欄位", len(mn.get("wrong", [])) == 1 and mn["wrong"][0]["solved"] and "answer" not in mn["wrong"][0], mn.get("wrong"))
st, fake = call("GET", f"/api/public/progress/{G}?dept=%E5%85%A8%E7%AB%99", headers={"X-Player-Id": str(A["id"]), "X-Player-Key": B["student_no"]})
check("用錯的金鑰冒充 A：拿不到 A 的個人資料", "mine" not in fake)
st, bm = call("GET", f"/api/public/progress/{G}?dept=%E5%85%A8%E7%AB%99", headers=me(B))
check("B 驗證後只看到自己的（空的）資料，看不到 A 的", bm.get("mine") == {} and not any(s["me"] for s in bm["students"]))
# 達到 3 人後才公開全站統計
others = [call("POST", "/api/players", {})[1] for _ in range(2)]
for p in others:
    for q in qs:
        call("POST", "/api/attempts", {"student": p["id"], "graph": G, "node": node, "question": q["id"], "choice": q["answer"]}, key(p))
st, pub3 = call("GET", f"/api/public/progress/{G}?dept=%E5%85%A8%E7%AB%99")
c = pub3["nodes"][node]["class"]
check("3 人後公開彙總：人數 3、首答題數與筆數正確", c and c["students"] == 3 and c["q_covered"] == len(qs) and c["answered"] == 3 * len(qs) and c["first_correct"] == 3 * len(qs) - 1, c)
# 老師端（測試伺服器沒設密碼，確認新欄位）
st, t = call("GET", f"/api/teacher/progress/{G}?dept=%E5%85%A8%E7%AB%99")
check("老師端：節點多了首答人數 students", st == 200 and t["nodes"][node]["students"] == 3, t["nodes"][node].get("students"))
st, d = call("GET", f"/api/teacher/students/{A['id']}/{G}")
check("老師端：學生明細有 first_correct", st == 200 and [q["first_correct"] for q in d["detail"][node]].count(False) == 1)
print(f"\n{sum(ok for _, ok in results)}/{len(results)} 通過")
