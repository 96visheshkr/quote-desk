import json, math
# 30 corrugated line items for a Pune FMCG plant. Sizes are internal L x W x H in mm.
spec = [
 # id, name, ply, L,W,H, annual qty, kind
 ("L01","RSC shipper - shampoo 180ml x 24",3,320,220,180,240000,"rsc"),
 ("L02","RSC shipper - shampoo 340ml x 12",3,300,230,220,180000,"rsc"),
 ("L03","RSC shipper - soap 100g x 72",3,360,240,150,300000,"rsc"),
 ("L04","RSC shipper - soap 4-pack x 18",3,330,260,160,150000,"rsc"),
 ("L05","RSC shipper - toothpaste 150g x 48",3,380,250,170,210000,"rsc"),
 ("L06","RSC shipper - talc 300g x 24",3,340,250,200,90000,"rsc"),
 ("L07","RSC shipper - hand wash 200ml x 24",3,350,240,190,120000,"rsc"),
 ("L08","RSC shipper - face cream 50g x 96",3,300,200,140,60000,"rsc"),
 ("L09","RSC e-com mailer - small",3,250,180,100,400000,"rsc"),
 ("L10","RSC e-com mailer - medium",3,350,250,150,260000,"rsc"),
 ("L11","RSC e-com mailer - large",3,450,350,200,110000,"rsc"),
 ("L12","RSC sample kit box",3,220,160,90,80000,"rsc"),
 ("L13","RSC shipper - detergent 1kg x 12",5,420,320,260,200000,"rsc"),
 ("L14","RSC shipper - detergent 2kg x 6",5,440,300,280,140000,"rsc"),
 ("L15","RSC shipper - floor cleaner 1L x 12",5,400,300,280,160000,"rsc"),
 ("L16","RSC shipper - dishwash 500ml x 24",5,420,280,240,130000,"rsc"),
 ("L17","RSC shipper - liquid detergent 2L x 6",5,450,300,300,90000,"rsc"),
 ("L18","RSC shipper - toilet cleaner 1L x 12",5,410,310,290,110000,"rsc"),
 ("L19","RSC shipper - edible oil 1L x 12",5,390,290,270,100000,"rsc"),
 ("L20","RSC shipper - edible oil 5L x 4",5,420,420,320,70000,"rsc"),
 ("L21","RSC master carton - export",5,500,400,350,40000,"rsc"),
 ("L22","RSC shipper - glass jar 500g x 12",5,380,290,180,50000,"rsc"),
 ("L23","Heavy-duty RSC - 20L carboy",7,320,320,480,24000,"rsc"),
 ("L24","Heavy-duty RSC - bulk 25kg powder",7,500,350,400,30000,"rsc"),
 ("L25","Heavy-duty RSC - machine spares",7,600,400,400,6000,"rsc"),
 ("L26","Die-cut mailer - gift pack",3,280,200,80,50000,"diecut"),
 ("L27","Die-cut tray - display shelf-ready",5,400,300,120,70000,"diecut"),
 ("L28","Partition set - 12 cell (glass jar)",3,380,290,170,50000,"partition"),
 ("L29","Corrugated sheet 1200 x 1000 (pallet)",5,1200,1000,0,60000,"sheet"),
 ("L30","Layer pad 1000 x 800",3,1000,800,0,90000,"sheet"),
]
gsm={3:480,5:760,7:1120}
lines=[]
for (i,n,p,L,W,H,q,k) in spec:
    if k=="sheet": area=L*W/1e6
    elif k=="partition": area=(L*H*3+W*H*4)/1e6*1.05
    elif k=="diecut": area=(L+2*H+40)*(W+2*H+40)/1e6*1.6
    else: area=(2*L+2*W+35)*(W+H)/1e6
    wt=round(area*gsm[p]/1000,3)
    lines.append(dict(id=i,description=n,ply=p,size_mm=(f"{L} x {W} x {H}" if H else f"{L} x {W}"),
       board_gsm=gsm[p],bursting_factor={3:18,5:20,7:22}[p],weight_kg=wt,annual_qty=q,uom="box" if k!="sheet" else ("sheet" if p==5 else "pad"),kind=k))
json.dump(lines,open("data/lines.json","w"),indent=1)
for l in lines: print(l["id"],l["ply"],l["size_mm"],l["weight_kg"],l["annual_qty"])
