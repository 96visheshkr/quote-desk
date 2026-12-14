import json, random
random.seed(7)
L=json.load(open("data/lines.json"))
FX=85.0
def base(l):
    r={3:40,5:43,7:47}[l["ply"]]
    p=l["weight_kg"]*r+ (1.2 if l["kind"]=="rsc" else 2.5)
    if l["kind"]=="diecut": p*=1.25
    if l["kind"]=="partition": p*=1.15
    return p
V={
 "A":dict(name="Shree Balaji Packaging",city="Chakan, Pune",mult=1.02,noise=.04),
 "B":dict(name="Kaveri Corrugators",city="Hosur",mult=1.00,noise=.05),
 "C":dict(name="Deccan Box Works",city="Hyderabad",mult=0.94,noise=.04),
 "D":dict(name="Pacific Pack Solutions",city="Chennai (Singapore HQ)",mult=0.97,noise=.05),
 "E":dict(name="Ganesh Cartons",city="Satpur, Nashik",mult=None,noise=0),
}
truth={}
for k,v in V.items():
    t={}
    for l in L:
        if k=="C" and l["ply"]==7: continue
        if k=="E":
            if l["kind"]=="rsc" and l["ply"] in (3,5):
                rate=38 if l["ply"]==3 else 42
                t[l["id"]]=dict(per_box_inr=round(l["weight_kg"]*rate,2),quoted=f"{rate}/kg",basis="per_kg")
            continue
        p=base(l)*v["mult"]*(1+random.uniform(-v["noise"],v["noise"]))
        t[l["id"]]=dict(per_box_inr=round(p,2))
    truth[k]=t
# Ganesh last-year rate card (photo) for non-RSC-3/5 items, per box
lastyr={}
for l in L:
    if not (l["kind"]=="rsc" and l["ply"] in (3,5)):
        lastyr[l["id"]]=round(base(l)*1.01,2)
        truth["E"][l["id"]]=dict(per_box_inr=lastyr[l["id"]],basis="per_box",note="from FY26 rate card photo")
json.dump(dict(fx_usd_inr=FX,truth=truth,lastyr=lastyr),open("data/truth.json","w"),indent=1)
for k in V: print(k,len(truth[k]))
tot={k:sum(truth[k][l["id"]]["per_box_inr"]*l["annual_qty"] for l in L if l["id"] in truth[k]) for k in V}
print({k:round(v/1e7,2) for k,v in tot.items()})
