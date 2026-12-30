"""Make the downloadable gym review from the public drawing archive.

Run with Python 3.10+ from any directory. Requires ReportLab, Pillow with
WebP support and fonttools[woff]. Use --source for a separate checkout of
the same public artwork when assembling the inspection passes on a branch.
"""
import csv
import os
from argparse import ArgumentParser
from datetime import datetime, timezone
from io import BytesIO
from math import hypot, sqrt
from pathlib import Path

from fontTools.ttLib import TTFont as Font
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image
from reportlab import rl_config
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[4]
PAGES = ROOT / "assets/pdf/coastal-gym-review.pdf"
W, H = A4
L = 38
R = W - L
SPAN = R - L
GUTTER = 16
COL = (SPAN - GUTTER) / 2
B = L + COL + GUTTER
INK = "#182f33"
SECOND = "#43585a"
ORANGE = "#a14322"
WARM = "#ed773e"
TEAL = "#225c5d"
PAPER = "#fcfaf5"
LINE = "#bac4be"


def fonts():
    # Instantiate the same open-licensed display and body faces used by the
    # portfolio. Keep all intermediate font data in memory.
    for name, family, weight, optical in (
        ("Sans", "Inter", 400, 14),
        ("Semibold", "Inter", 600, 14),
        ("Display", "Newsreader", 500, 36),
    ):
        font = Font(ROOT / f"assets/fonts/{family.lower()}/{family}.woff2")
        face = instantiateVariableFont(font, {"wght": weight, "opsz": optical}, inplace=True)
        face.flavor = None
        for platform, enc, lang in ((3, 1, 1033), (1, 0, 0)):
            face["name"].setName(f"{family}-{name}", 6, platform, enc, lang)
        buffer = BytesIO()
        face.save(buffer)
        buffer.seek(0)
        pdfmetrics.registerFont(TTFont(name, buffer))


class Review:
    def __init__(self, source):
        rl_config.useA85 = False  # Embed the JPEG streams without ASCII expansion.
        self.archive = source / "artwork/concepts/coastal-home"
        self.drawings = source / "docs/images"
        self.images = {}
        self.c = Canvas(str(PAGES), pagesize=A4, invariant=True, pageCompression=1, initialFontName="Sans")
        self.c.setTitle("The gym garden | Little La Jolla")
        self.c.setAuthor("Sirui Tao")
        self.c.setCreator("Little La Jolla architectural review")
        self.c.setSubject("Architectural review of the gym, terrace and exercise equipment in a digital coastal house")
        self.c.setViewerPreference("DisplayDocTitle", "true")

    def line(self, x, y, u, v, color=LINE, weight=0.7):
        self.c.setStrokeColor(HexColor(color))
        self.c.setLineWidth(weight)
        self.c.line(x, H-y, u, H-v)

    def fill(self, x, y, w, h, color):
        self.c.setFillColor(HexColor(color))
        self.c.rect(x,H-y-h,w,h,stroke=0,fill=1)

    def text(self, x, y, s, size=10.2, face="Sans", color=INK, right=False, width=None):
        w = pdfmetrics.stringWidth(s, face, size)
        if width is not None and w > width + .01:
            raise ValueError(f"{s!r} needs {w:.1f} pt, has {width:.1f}")
        if right:
            x -= w
        self.c.setFillColor(HexColor(color))
        self.c.setFont(face, size)
        self.c.drawString(x, H-y, s)

    def paragraph(self, x, y, width, text, size=10.3, lead=14.8, max_lines=4, color=INK):
        words = text.split()
        lines = []
        line = ""
        for word in words:
            test = (line+" "+word).strip()
            if pdfmetrics.stringWidth(test,"Sans",size) > width:
                lines.append(line)
                line = word
            else:
                line = test
        lines.append(line)
        if len(lines)>max_lines:
            raise ValueError(f"Too many lines ({len(lines)}/{max_lines}) for {text!r}")
        for i, s in enumerate(lines):
            self.text(x,y+i*lead,s,size,"Sans",color,width=width)

    def caption(self, x, y, width, text, lines=2):
        self.paragraph(x, y, width, text, 9.2, 13.2, lines, SECOND)

    def tag(self,x,y,label):
        self.text(x,y,label,8.7,"Semibold",ORANGE)

    def photo(self, filename, x, top, width, box=None):
        # Source panels retain their aspect ratio. PDF clipping selects a
        # single panel in a multi-view sheet without resampling the artwork.
        file = self.drawings / filename if "/" not in filename else self.archive / ("2026-12-29-" + filename)
        if file not in self.images:
            with Image.open(file) as image:
                stream = BytesIO()
                image.convert("RGB").save(stream,format="JPEG",quality=87,subsampling=2,optimize=True)
                stream.seek(0)
                self.images[file] = (ImageReader(stream), image.size)
        source, (sw,sh) = self.images[file]
        x0, y0, x1, y1 = box or (0,0,sw,sh)
        assert 0 <= x0 < x1 <= sw and 0 <= y0 < y1 <= sh
        scale = width/(x1-x0)
        h = scale*(y1-y0)
        self.c.saveState()
        path = self.c.beginPath()
        path.rect(x,H-top-h,width,h)
        self.c.clipPath(path,stroke=0)
        self.c.drawImage(source,x-scale*x0,H-top-scale*(sh-y0),scale*sw,scale*sh)
        self.c.restoreState()

    def page(self, number, section, title, intro, source):
        c=self.c
        self.fill(0,0,W,H,PAPER)
        c.bookmarkPage(section)
        c.addOutlineEntry(title,section)
        c.setFillColor(HexColor(WARM))
        c.circle(L+6,H-31,5.8,fill=1,stroke=0)
        self.fill(L,34,12,4,PAPER)
        self.line(L-1,34,L+14,34,TEAL,1)
        self.line(L+2,36.7,L+11,36.7,TEAL,.75)
        self.text(L+22,35,"Little La Jolla",10,"Semibold")
        self.text(L+109,35,"Architectural review",9,"Sans",SECOND)
        self.text(R,35,section.upper(),8.4,"Semibold",ORANGE,right=True)
        self.line(L,49,R,49)
        self.text(L,98,title,35.5,"Display",width=SPAN)
        self.paragraph(L,123,SPAN,intro,11.2,15.5,2)
        self.line(L,793,R,793)
        self.text(L,811,"Sirui Tao",8.5,"Semibold")
        self.text(L+51,811,source,8.1,"Sans",SECOND,width=385)
        self.text(R,811,f"{number:02}   /   {self.count:02}",8.5,"Semibold",TEAL,right=True)
        c.linkURL("https://dylantao.github.io/",(L,H-815,L+40,H-801),relative=0,thickness=0)

    def introduction(self):
        self.page(1, "The brief", "The gym garden",
                  "The old dining terrace stood between the rower and the Pacific. Moving the table to the study side left room for a lawn, a water wall and a clear view from the seat.",
                  "Little La Jolla   /   Design review, 29 December 2026")
        self.photo("gym-garden-built-2026-11-19.webp",L,162,SPAN,(46,148,1434,692))
        self.caption(L,382,SPAN,"19 November 2026   /   From the pool, the cedar bath is on the left and the gym is on the right. The lawn fills the foreground. A small patch of planting sits apart from the water.")
        self.photo("gym-garden-massing-f-2026-11-18.webp",L,427,SPAN)
        self.caption(L,604,SPAN,"18 November 2026   /   Plan F shows the cliff face at left and the house with its roofs lifted at right. The green area beside the pool marks the proposed lawn. The sea is at the bottom.")
        self.line(L,647,R,647)
        self.text(L,677,"What the drawing misses",17,"Display",TEAL)
        self.paragraph(L,699,COL,"The plan gives the water a clear edge. At ground level, the lawn dominates. The view from the pool also raises a practical question. Can those panes span the arch?",10.2,14.7,5)
        self.text(B,677,"Three separate inspections",17,"Display",TEAL)
        self.paragraph(B,699,COL,"The door, garden and equipment studies each use a separate version of the digital house. Compare views within each study. To judge all three together, walk from the rack to the mat.",10.2,14.7,5)
        self.c.showPage()

    def elevation(self):
        # The cross-vault is circular in X. Its projection along the diagonal
        # sill is wider by span / 5. Mirrored to match the view from the lawn.
        span=hypot(5,3.7)
        start,end=.82,span-.08
        radius=(2.5**2+.9**2)/1.8
        scale=217/span
        base=297
        X=lambda u: L+217-u*scale
        Y=lambda h: base-h*scale
        def crown(u):
            return 3.48-radius+sqrt(radius**2-(5*u/span-2.5)**2)
        self.fill(X(end),Y(2.497),scale*(end-start),2.497*scale,"#e2ece8")
        self.fill(X(start),Y(2.497),scale*start,2.497*scale,"#f1d9bb")
        arc = self.c.beginPath()
        arc.moveTo(X(0),H-Y(2.56))
        for i in range(49):
            u=span*i/48
            arc.lineTo(X(u),H-Y(crown(u)))
        arc.lineTo(X(span),H-Y(2.56))
        arc.close()
        self.c.setFillColor(HexColor("#f1d9bb"))
        self.c.setStrokeColor(HexColor(TEAL))
        self.c.setLineWidth(1)
        self.c.drawPath(arc,fill=1,stroke=1)
        for i in range(7):
            u=start+i*(end-start)/6
            self.line(X(u),Y(0),X(u),Y(crown(u) if i in (0,2,4) else 2.5),TEAL,.95)
        for u in (0,span):
            self.line(X(u),base,X(u),Y(crown(u)),TEAL,1.7)
        self.line(L,Y(2.53),L+217,Y(2.53),TEAL,2.1)
        self.line(L,base,L+217,base,TEAL,1.5)
        self.text(L+69,197,"Fixed fanlight",8.2,"Semibold",width=54)
        self.fill(L+45,246,94,14,"#e2ece8")
        self.text(L+54,256,"Six folding leaves",9.2,"Semibold")
        self.line(L,309,L+217,309,SECOND,.65)
        for x in [L,L+217]:
            self.line(x,305,x,313,SECOND,.75)
        self.fill(L+87,303,43,13,PAPER)
        self.text(L+94,312,"6.22 m",8.5,"Semibold")
        self.fill(L,326,4.18*scale,4,TEAL)
        self.fill(L+4.18*scale,326,217-4.18*scale,4,WARM)
        self.text(L,343,"4.18 m of glass",8.4,"Semibold",TEAL)
        self.text(L+217,343,"2.04 m short",8.4,"Semibold",ORANGE,right=True)

    def glazing(self):
        self.page(2,"Glazing","Could the doors close?",
                  "The diagonal sill measures 6.22 m between the stone walls. Even laid end to end, the four old panes covered only 4.18 m. The tallest edge stopped at 2.51 m.",
                  "Glazing study   /   Measured front and garden views, 29 December 2026")
        self.elevation()
        self.tag(B,174,"THE NEW FRONT   /   VIEW FROM THE GARDEN")
        self.paragraph(B,195,COL,"The arch rises from 2.58 m at the sides to 3.48 m at the centre. Fixed glass follows its 48 segments. A straight rail below carries six folding leaves about 887 mm wide each.",10.1,14.2,5)
        self.paragraph(B,269,COL,"The fixed pane beside the stack lets the hinges turn clear of the wall. A channel at the far end takes the leading edge.",10.1,14.2,4)
        self.caption(B,326,COL,"Closure checks sampled 96 positions at nine heights and the fold at one-degree intervals.")
        self.photo("gym-arch/garden.webp",L,365,SPAN)
        self.tag(L,739,"TOP ROW")
        self.tag(B,739,"BOTTOM ROW")
        self.paragraph(L,757,COL,"Earlier fit at left. At right, the six leaves stack to one side for the public walk-through.",9.5,13,2)
        self.paragraph(B,757,COL,"The half-folded and closed positions are tests only. The doors stay open for visitors.",9.5,13,2)
        self.c.showPage()

    def garden(self):
        self.page(3, "Planting", "Where the grass meets stone",
                  "The lawn cut into a raised gravel oval. Pale paving still showed between the stones and the fountain. The new planting bed follows the curve of the turf right up to the basin.",
                  "Garden study   /   Six views at 4:15 pm Pacific, reviewed 29 December 2026")
        self.photo("gym-lawn/oval.webp",L,162,COL)
        self.photo("gym-lawn/inlay.webp",B,162,COL)
        self.tag(L,349,"BEFORE")
        self.tag(B,349,"AFTER")
        self.caption(L,366,COL,"The gravel has a visible lip. The stones sit close to the basin, but the two edges never meet.")
        self.caption(B,366,COL,"The new planting wraps the trough. Low shoots and smaller cobbles fill out the far end.")
        self.photo("gym-lawn/approach.webp",L,407,SPAN,(0,176,1200,780))
        self.caption(L,684,SPAN,"A timber screen fits in the 30 mm gap behind the basalt. The sloping stone border follows the 38 corners of the lawn, leaving the exercise mat clear.")
        self.line(L,719,R,719)
        self.tag(L,740,"RENDERING COST")
        self.tag(B,740,"IN PENCIL")
        self.paragraph(L,757,COL,"One mesh adds 2,788 triangles. Across six views it added three or four draw calls per frame.",9.5,13,2)
        self.paragraph(B,757,COL,"The first pencil drawing lost the falling water against pale stone. See the comparison on page 5.",9.5,13,2)
        self.c.showPage()

    def equipment(self):
        self.page(4, "Equipment", "The rack from both sides",
                  "A white plate hid the red pair. From the lawn, the only clues were green and blue. A smaller peg for the 2.5 kg plates gives every stack a visible number.",
                  "Equipment study   /   Five figures, 96 poses per machine, 29 December 2026")
        self.photo("equipment/plates.webp",L,159,SPAN)
        self.caption(L,351,SPAN,"From the gym, 15 kg sits above 25 kg. From the garden, 10 kg sits above 20 kg. The rack labels use kilograms. Training loads on the working bar still use pounds.")
        self.photo("equipment/compare.webp",L,393,COL,(598,406,1190,806))
        self.photo("equipment/compare.webp",B,393,COL,(598,810,1190,1210))
        self.tag(L,581,"STATIONARY BIKE")
        self.tag(B,581,"ROWER")
        self.caption(L,598,COL,"A drive cover, padded saddle and resistance knob make the bike easier to recognise.")
        self.caption(B,598,COL,"The fan turns behind a fixed grille. The bike and rower displays both show the resting position.")
        self.line(L,628,R,628)
        self.text(L,654,"Clearance at the controls",16.3,"Display",TEAL)
        self.text(L,675,"Closest target",8.9,"Semibold",SECOND)
        self.text(L+205,675,"Hand",8.9,"Semibold",SECOND,right=True)
        self.text(L+275,675,"Foot",8.9,"Semibold",SECOND,right=True)
        self.line(L,682,L+276,682)
        for y, label, a,b in ((699,"Bike",76,56),(718,"Rower",60,82)):
            self.text(L,y,label,10.1,"Semibold")
            self.text(L+205,y,f"{a} mm",10.1,right=True)
            self.text(L+275,y,f"{b} mm",10.1,right=True)
        self.caption(L,741,278,"The hands and feet cleared the new parts. A low view of the first stroke caught the tail passing through the near rail.",3)
        self.photo("equipment/using.webp",R-214,637,214,(598,2,1190,402))
        self.c.showPage()

    def follow_up(self):
        self.page(5, "In use", "What the still missed",
                  "Moving the seat revealed a collision beneath the rower. Switching the terrace to Pencil made the water disappear against the stone.",
                  "Matched views   /   Rowing stroke and garden cascade, 29 December 2026")
        self.tag(L,166,"FIRST STROKE")
        self.tag(B,166,"AFTER ADJUSTING TWO JOINTS")
        self.photo("tail-row/row.webp",L,175,SPAN)
        self.text(L,379,"Clear of the sliding seat",18,"Display",TEAL)
        self.paragraph(L,398,SPAN,"The tail dipped 28 mm below the floor. It now lifts at the hip and uncurls at the tip as the seat slides forward. We checked 121 samples over one stroke. The tail kept at least 5 mm of clearance throughout those 2.5 seconds.",10.2,14.2,3)
        self.line(L,450,R,450)
        self.tag(L,474,"STONE THROUGH WATER")
        self.tag(B,474,"PENCIL FOLLOWING THE FLOW")
        self.photo("ink-flow/flow.png",L,483,SPAN)
        self.text(L,708,"Keeping the wall visible",18,"Display",TEAL)
        self.paragraph(L,727,SPAN,"The pencil followed the joint between the stones straight through the falling water. The new strokes follow the folds in the sheet and the ripples where it lands. Switch back to the sunlit terrace and the same camera gives a pixel-for-pixel match.",10.2,14.2,3)
        self.c.showPage()

    def ceiling(self):
        self.page(6, "Light", "What holds the lights?",
                  "Looking up from the bench revealed four cables that ended in midair. The stone above them also carries the punching bag. It can stay in place even if the roof over the garden rises.",
                  "Ceiling details on the site   /   Two studies in Blender, 29 December 2026")
        self.tag(L,166,"BEFORE")
        self.tag(B,166,"ON THE SITE")
        self.photo("gym-light/cables.webp",L,175,SPAN)
        self.caption(L,369,COL,"The gaps between the cables and the stone ranged from 304 to 742 mm.")
        self.caption(B,369,COL,"Each cable now meets a brass sleeve and a small black plate. The lights stayed at the same height.")
        self.line(L,410,R,410)
        self.tag(L,436,"THE CURRENT OPENING")
        self.tag(B,436,"A HIGH WINDOW   /   PROPOSAL")
        self.photo("gym-light/garden.webp",L,445,SPAN)
        self.caption(L,612,COL,"The ceiling over the weights sits 3.70 m above the floor. The rock continues out over the lawn.")
        self.caption(B,612,COL,"Three panes follow the arch where the ceiling ends. The new roof over the lawn reaches 5.75 m.")
        self.tag(L,677,"FROM THE LAWN   /   FOUR IN THE AFTERNOON, JUNE 21")
        self.paragraph(L,700,SPAN,"The light reaches farther into the room. It catches the rower and the floor under the bike. At the back of the room, the weights stay in shade. From the bench, the bigger change is how much sky you see over the lawn.",11.2,16,4)
        self.c.showPage()

    def shade(self):
        self.page(7, "Daylight", "How much shade stays?",
                  "From the bench, the low shelf frames the ocean. Raising it opens the view and lets sun reach the bike. I tried extending the roof toward the water in two steps.",
                  "View from the bench   /   Five shade studies at 4 pm on June 21")
        self.tag(L,166,"A   /   CURRENT SHELF")
        self.tag(B,166,"B   /   HIGH ROOF")
        self.photo("gym-light/overhang.webp",L,175,SPAN,(0,0,1416,400))
        self.tag(L,343,"C   /   HIGH ROOF EXTENDED 1.5 M")
        self.tag(B,343,"D   /   HIGH ROOF EXTENDED 3 M")
        self.photo("gym-light/overhang.webp",L,352,SPAN,(0,400,1416,800))
        with (self.archive / "2026-12-29-gym-light/survey.csv").open(newline="") as file:
            survey = {(r["option"],r["area"]): r for r in csv.DictReader(file)}
        self.tag(L,530,"DIRECT SUN   /   MINUTES FROM NOON TO 8 PM, JUNE 21")
        self.tag(R-165,530,"E   /   SHADE BY THE WATER WALL")
        self.photo("gym-light/shade.webp",R-165,543,165)
        self.caption(R-165,652,165,"A 2.8 m canopy over the planting bed.",2)
        columns = ((L+180,"Bike"),(L+240,"Bench"),(L+325,"Lawn average"))
        self.text(L,554,"Roof",9.4,"Semibold",SECOND)
        for x,title in columns:
            self.text(x,554,title,9.4,"Semibold",SECOND,right=True)
        self.line(L,562,L+325,562)
        for i,(key,name) in enumerate((("present","A    Current shelf"),("stratum","B    High roof"),
                                      ("plus1.5","C    Extended 1.5 m"),("plus3","D    Extended 3 m"),
                                      ("shade","E    Side canopy"))):
            y=581+19*i
            self.text(L,y,name)
            for (x,_),area in zip(columns,("bike","bench","lawn grid")):
                value=float(survey[key,area]["jun_minutes"])
                self.text(x,y,f"{value:g}",right=True)
        self.caption(L,683,SPAN,"I checked for direct sun every ten minutes through clear glass. The bike and bench each have nine sample points at 1.45 m. The lawn average covers twenty seated positions at 1.10 m.",2)
        self.line(L,710,R,710)
        self.paragraph(L,733,SPAN,"The side canopy shades the bike better than either roof extension. It leaves most of the lawn exposed. For now the house on the site keeps its low shelf.",11.2,16,3)
        self.c.showPage()

    def write(self):
        sheets = (self.introduction, self.glazing, self.garden, self.equipment,
                  self.follow_up, self.ceiling, self.shade)
        self.count = len(sheets)
        for sheet in sheets:
            sheet()
        self.c.save()


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=ROOT, help="Public artwork checkout")
    args = parser.parse_args()
    # Local midnight in La Jolla on the review date. Invariant mode alone
    # would label the review as a document from the year 2000.
    review_date = datetime(2026, 12, 29, 8, tzinfo=timezone.utc)
    os.environ.setdefault("SOURCE_DATE_EPOCH", str(int(review_date.timestamp())))
    fonts()
    Review(args.source).write()
    print(PAGES)
