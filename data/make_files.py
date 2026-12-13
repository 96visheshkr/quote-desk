import json, random, math
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from docx import Document
from docx.shared import Pt
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, TableStyle, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from PIL import Image, ImageDraw, ImageFont, ImageFilter
random.seed(11)
L={l["id"]:l for l in json.load(open("data/lines.json"))}
T=json.load(open("data/truth.json")); tr=T["truth"]; FX=T["fx_usd_inr"]
OUT="app/samples/"
def outer_in(l):
    d=[int(x) for x in l["size_mm"].split(" x ")]
    pad={3:6,5:10,7:14}[l["ply"]]
    return " x ".join(f"{(x+pad)/25.4:.1f}" for x in d)

# ---------- A: Excel that ignores the template ----------
wb=Workbook(); ws=wb.active; ws.title="Quotation"
ws["A1"]="SHREE BALAJI PACKAGING"; ws["A1"].font=Font(bold=True,size=16,color="8B0000")
ws["A2"]="Plot 44, MIDC Phase II, Chakan, Pune 410501  |  GSTIN 27ABCPS1234K1Z5"
ws["A3"]="Quotation No. SBP/Q/26-27/0912     Date: 03-Dec-2026     Kind Attn: Category Buyer, Packaging"
ws["A4"]="Our offer for corrugated boxes as per your enquiry. Sizes are OUTER dimensions in inches."
hdr=["Sr","Our Code","Item","Size (in) LxWxH","Ply","BF","Rate (Rs.)","Per","Remarks"]
ws.append([]); ws.append(hdr)
for c in ws[6]: c.font=Font(bold=True,color="FFFFFF"); c.fill=PatternFill("solid",fgColor="8B0000")
order=sorted(L, key=lambda i:(-L[i]["ply"], random.random()))
for n,i in enumerate(order,1):
    l=L[i]; p=tr["A"][i]["per_box_inr"]
    nick=l["description"].replace("RSC shipper - ","").replace("RSC ","").replace("Heavy-duty ","HD ")
    if l["ply"]==3: rate,per=round(p*100,0),"100 Nos"
    else: rate,per=round(p,2),"Nos"
    size=outer_in(l) if l["kind"]!="sheet" else f"{int(l['size_mm'].split(' x ')[0])/25.4:.1f} x {int(l['size_mm'].split(' x ')[1])/25.4:.1f}"
    ws.append([n,f"SBP-{1000+n*7}",f"{l['ply']}Ply {nick}",size,l["ply"],l["bursting_factor"],rate,per,"Printing 1 colour incl." if l['kind']=='rsc' else ""])
for col,w in zip("ABCDEFGHI",[5,10,42,18,5,5,11,9,22]): ws.column_dimensions[col].width=w
ws.append([]); ws.append(["","","Rates are FOR delivered your Pune plant. GST 18% extra. Payment 45 days. Validity 30 days."])
t=wb.create_sheet("Compliance")
for r in [["Question","Answer"],["ISO 9001","Yes - certificate valid till Aug 2027 (copy attached)"],["BCT / ECT test report","Yes, with every lot"],["Recycled content","Approx 70% recycled kraft"],["Capacity","900 MT per month"],["Lead time","10 days from PO"]]: t.append(r)
t.column_dimensions["A"].width=26; t.column_dimensions["B"].width=50
wb.save(OUT+"A_Shree_Balaji_quotation.xlsx")

# ---------- B: PDF on letterhead, discount in a footnote ----------
ss=getSampleStyleSheet(); small=ParagraphStyle("s",parent=ss["Normal"],fontSize=7,leading=9)
doc=SimpleDocTemplate(OUT+"B_Kaveri_Corrugators_offer.pdf",pagesize=A4,topMargin=36,bottomMargin=36)
el=[Paragraph("<font size=18 color='#0b4f6c'><b>KAVERI CORRUGATORS PVT. LTD.</b></font>",ss["Normal"]),
    Paragraph("<font size=8>SIPCOT Phase I, Hosur 635126, Tamil Nadu  &middot;  ISO 9001:2015  &middot;  sales@kavericorr.example</font>",ss["Normal"]),Spacer(1,14),
    Paragraph("Ref: KC/BLR/2026/1187 &nbsp;&nbsp; Dated 04.12.2026",ss["Normal"]),
    Paragraph("Sub: Our most competitive offer against your RFQ for corrugated packaging, FY 2027",ss["Normal"]),Spacer(1,8),
    Paragraph("Dear Sir/Madam, we thank you for the opportunity and are pleased to quote as under. All rates in INR per piece&dagger;.",ss["Normal"]),Spacer(1,8)]
rows=[["#","Description","Ply","Size (mm, ID)","Rate/pc (INR)"]]
for n,i in enumerate(sorted(L),1):
    l=L[i]; rows.append([str(n),l["description"],str(l["ply"]),l["size_mm"],f"{tr['B'][i]['per_box_inr']:.2f}"])
tb=Table(rows,colWidths=[20,230,28,100,80])
tb.setStyle(TableStyle([("FONT",(0,0),(-1,-1),"Helvetica",7.5),("FONT",(0,0),(-1,0),"Helvetica-Bold",7.5),("GRID",(0,0),(-1,-1),.3,colors.grey),("BACKGROUND",(0,0),(-1,0),colors.HexColor("#d9ecf2")),("ALIGN",(4,1),(4,-1),"RIGHT")]))
el+= [tb,Spacer(1,10),
 Paragraph("Terms: Ex-works Hosur. Taxes as applicable. Payment 60 days from invoice. Offer valid 45 days.",ss["Normal"]),Spacer(1,60),
 Paragraph("&dagger; Rates shown are before our 2.5% trade discount, which is extended on all orders where the cumulative quarterly purchase order value exceeds Rs. 20,00,000. Transit insurance in customer's scope.",small)]
from reportlab.platypus import PageBreak
el+=[PageBreak(),Paragraph("<b>Annexure: Supplier questionnaire</b>",ss["Normal"]),Spacer(1,8)]
qa=[["ISO 9001 certificate","Yes, valid till January 2028"],["BCT/ECT test reports","Yes, lot-wise test certificate with each dispatch"],["Recycled / FSC","FSC Mix certified, ~60% recycled"],["Monthly capacity","1,400 MT"],["Lead time","14 days"]]
t2=Table(qa,colWidths=[160,300]); t2.setStyle(TableStyle([("GRID",(0,0),(-1,-1),.3,colors.grey),("FONT",(0,0),(-1,-1),"Helvetica",8)]))
el.append(t2); doc.build(el)

# ---------- C: Word doc, commercials in paragraphs ----------
d=Document(); st=d.styles["Normal"]; st.font.size=Pt(10.5)
d.add_heading("Deccan Box Works",1)
d.add_paragraph("Plot 7, IDA Jeedimetla, Hyderabad 500055"); d.add_paragraph("Date: 5 December 2026")
d.add_paragraph("Dear Procurement Team,")
d.add_paragraph("Thank you for including us in your enquiry. We have studied your requirement and are happy to share our proposal below. All prices are per box, in Indian Rupees, delivered to your Pune plant, with GST at 18% extra.")
groups=[("3-ply",[i for i in sorted(L) if L[i]["ply"]==3]),("5-ply",[i for i in sorted(L) if L[i]["ply"]==5])]
for g,ids in groups:
    parts=[]
    for i in ids:
        l=L[i]; nm=l["description"].split(" - ")[-1] if " - " in l["description"] else l["description"]
        parts.append(f"{nm} ({l['size_mm']} mm) at Rs {tr['C'][i]['per_box_inr']:.2f}")
    d.add_paragraph(f"For the {g} range, our prices are as follows: "+"; ".join(parts)+".")
d.add_paragraph("Regarding the 7-ply heavy-duty boxes (20L carboy, bulk 25kg powder and machine spares), we regret that we do not manufacture 7-ply board at present and are therefore unable to quote for these three items.")
d.add_paragraph("Payment terms: 30 days from invoice. This offer is valid for 30 days.")
d.add_paragraph("On your questionnaire: our ISO 9001 certificate lapsed in March 2026 and the renewal audit is scheduled for January 2027. BCT test reports can be provided on request but are not issued with every lot. Our board uses about 80% recycled fibre. Monthly capacity is 600 tonnes and lead time is 12 days.")
d.add_paragraph("We look forward to a long association.\n\nWarm regards,\nR. Venkatesh, Director")
d.save(OUT+"C_Deccan_Box_Works_proposal.docx")

# ---------- D: email body in USD ----------
lines=[]
for i in sorted(L):
    l=L[i]; usd=tr["D"][i]["per_box_inr"]/FX
    short=l["description"].replace("RSC shipper - ","Shipper ").replace("Heavy-duty RSC - ","HD ")
    lines.append(f"{i}  {short:<44} USD {usd:.3f}")
D=f"""From: quotes@pacificpack.example
To: buyer@yourco.example
Subject: RE: RFQ corrugated packaging FY27 - Pacific Pack offer
Date: Fri, 5 Dec 2026 18:42 +0530

Hi,

Pls find our best rates below. All prices USD per box, FOB our Chennai (Sriperumbudur) plant; freight to Pune at actuals.
Payment 30 days. Prices valid 15 days due to kraft paper volatility.

{chr(10).join(lines)}

Compliance: ISO 9001 & ISO 14001 certified (valid 2028), lot-wise BCT/ECT reports, FSC certified board,
capacity 2,000 MT/month, lead time 21 days.

Regards,
Mei Lin Tan
Pacific Pack Solutions | Singapore - Chennai
"""
open(OUT+"D_Pacific_Pack_email.txt","w").write(D)

# ---------- E: one-line email + angled photo of last year's rate card ----------
E="""From: ganeshcartons.bhosari@gmail.example
To: buyer@yourco.example
Subject: Re: RFQ corrugated packaging FY27
Date: Mon, 8 Dec 2026 21:07 +0530

Sir, Rs.42/kg for the 5-ply, 38 for the 3-ply, rest same as last year, freight extra. Last year card attached.

Sent from my phone
"""
open(OUT+"E_Ganesh_Cartons_email.txt","w").write(E)

# rate card image
W,H=1400,1900
img=Image.new("RGB",(W,H),(246,243,232)); dr=ImageDraw.Draw(img)
fb=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",54)
fr=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",30)
fs=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",24)
dr.text((90,80),"GANESH CARTONS",font=fb,fill=(30,30,90))
dr.text((90,150),"Bhosari MIDC, Pune  -  Ph 98xxxxxx21",font=fs,fill=(60,60,60))
dr.text((90,210),"RATE CARD  FY 2025-26  (per piece, Rs., ex-factory)",font=fr,fill=(20,20,20))
y=290
dr.line((80,y-10,W-80,y-10),fill=(0,0,0),width=3)
rows=[("3 ply RSC boxes (all sizes)","Rs 36 / kg"),("5 ply RSC boxes (all sizes)","Rs 40 / kg")]
for i in sorted(T["lastyr"]):
    l=L[i]; nm=l["description"].replace("Heavy-duty RSC - ","7ply HD box - ")
    rows.append((f"{nm}  [{l['size_mm']}]",f"{T['lastyr'][i]:.2f}"))
for a,b in rows:
    dr.text((90,y),a,font=fr,fill=(15,15,15)); dr.text((W-330,y),b,font=fr,fill=(15,15,15))
    y+=74; dr.line((80,y-14,W-80,y-14),fill=(150,150,150),width=1)
dr.text((90,y+30),"Rates subject to kraft paper price. GST extra. Transport extra.",font=fs,fill=(60,60,60))
# handwritten-ish note
dr.text((820,y+90),"old rates - Ganesh",font=fr,fill=(20,60,160))
# perspective warp: photographed at an angle
def coeffs(pa,pb):
    import numpy as np
    m=[]
    for p1,p2 in zip(pa,pb):
        m.append([p1[0],p1[1],1,0,0,0,-p2[0]*p1[0],-p2[0]*p1[1]]); m.append([0,0,0,p1[0],p1[1],1,-p2[1]*p1[0],-p2[1]*p1[1]])
    A=np.matrix(m,dtype=float); B=np.array(pb).reshape(8)
    return np.array(np.dot(np.linalg.inv(A.T*A)*A.T,B)).reshape(8)
CW,CH=1500,2000
canvas=Image.new("RGB",(CW,CH),(92,74,60))
dst=[(170,130),(1370,185),(1300,1880),(90,1790)]
c=coeffs(dst,[(0,0),(W,0),(W,H),(0,H)])
warp=img.transform((CW,CH),Image.PERSPECTIVE,c,Image.BICUBIC)
mask=Image.new("L",(W,H),255).transform((CW,CH),Image.PERSPECTIVE,c,Image.BICUBIC)
canvas.paste(warp,(0,0),mask)
# uneven lighting + shadow + noise
import numpy as np
a=np.asarray(canvas).astype(np.float32)
yy,xx=np.mgrid[0:CH,0:CW]
light=0.75+0.35*(xx/CW)*(1-0.4*yy/CH); shade=np.where(xx+0.6*yy<700,0.72,1.0)
a=a*light[...,None]*shade[...,None]+np.random.normal(0,7,a.shape)
canvas=Image.fromarray(np.clip(a,0,255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.1)).resize((1050,1400))
canvas.save(OUT+"E_Ganesh_rate_card_photo.jpg",quality=62)
print("done")
