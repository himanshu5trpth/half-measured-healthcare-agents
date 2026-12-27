"""PRISMA flow and reference architecture, and the Canvas that taxonomy.py uses too. One set of coordinates gives an editable .drawio file and a PDF/PNG.
Counts come from the sheet at run time, so the diagrams cannot drift away from the data."""
import base64, html, warnings, zlib
from urllib.parse import quote
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Ellipse, FancyBboxPatch, PathPatch, Rectangle
from matplotlib.path import Path as MPath
from common import *
from extra_coding import MAINT
warnings.filterwarnings("ignore", message="This pattern")

plt.rcParams.update({"font.family": "serif", "font.serif": ["Times New Roman", "Liberation Serif", "Times", "STIXGeneral"], "pdf.fonttype": 42})


class Canvas:
    """Units are points. y grows downward, as in draw.io."""
    def __init__(s, w, h, name, x0=0): s.w, s.h, s.name, s.c, s.n = w, h, name, [], 1; s.fig = plt.figure(figsize=(w / 72, h / 72)); s.ax = s.fig.add_axes([0, 0, 1, 1]); s.ax.set_xlim(x0, x0 + w); s.ax.set_ylim(h, 0); s.ax.axis("off")

    def text_size(s, t, size, bold): f = s.ax.text(0, 0, t, fontsize=size, fontweight="bold" if bold else "normal"); b = f.get_window_extent(s.fig.canvas.get_renderer()); f.remove(); k = 72 / s.fig.dpi; return b.width * k, b.height * k

    def box(s, x, y, w, h, t="", fill="#FFFFFF", line="none", size=7.5, bold=False, color="#1F2933", r=3, align="center", dash=False, rot=0, lw=.7, valign="middle", check=True, italic=False, z=1, ls=1.15):
        s.n += 1; i = f"n{s.n}"
        if t and check:
            tw, th = s.text_size(t, size, bold); aw, ah = (h, w) if rot else (w, h)
            if tw > aw - 1 or th > ah + 1.5: print(f"CHECK {s.name}: '{t}' needs {tw:.0f}x{th:.0f}, box is {aw:.0f}x{ah:.0f}")
        if dash == "hatch": s.ax.add_patch(FancyBboxPatch((x + r, y + r), w - 2 * r, h - 2 * r, boxstyle=f"round,pad={r}", fc="#FFFFFF", ec="#9AA3B0", hatch="/" * 9, lw=0, zorder=z)); fill, dash, hs = "none", False, True
        else: hs = False
        if fill != "none" or line != "none": s.ax.add_patch(FancyBboxPatch((x + r, y + r), w - 2 * r, h - 2 * r, boxstyle=f"round,pad={r}" if r else "square,pad=0", fc=fill, ec=line, lw=lw if line != "none" else 0, ls=(0, (4, 3)) if dash else "-", zorder=z))
        if t: s.ax.text(x + (w / 2 if align == "center" or rot else 4), y + (h / 2 if valign == "middle" else 3), t, ha="center" if align == "center" or rot else "left", va=("center" if rot or "\n" in t else "center_baseline") if valign == "middle" else "top", fontsize=size, fontweight="bold" if bold else "normal", color=color, rotation=rot, linespacing=ls, style="italic" if italic else "normal", zorder=z + 2)
        st = f"rounded={int(r > 0)};absoluteArcSize=1;arcSize={2 * r};whiteSpace=wrap;html=1;fillColor={'#FFFFFF' if hs else fill};strokeColor={line};strokeWidth={lw};fontFamily=Times New Roman;fontSize={size};fontStyle={int(bold) + 2 * int(italic)};fontColor={color};align={align};verticalAlign={valign};spacing=1;spacingLeft={3 if align == 'left' else 0};" + ("dashed=1;dashPattern=4 3;" if dash else "") + ("horizontal=0;" if rot else "")
        s.c.append(f'<mxCell id="{i}" value="{html.escape(html.escape(t).replace(chr(10), "<br>"))}" style="{st}" vertex="1" parent="1"><mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')
        if hs: s.stripes([(x, y), (x + w, y), (x + w, y + h), (x, y + h)])
        return x, y, w, h

    def lane(s, x, y, w, h, head, hh, fill, line, size):
        """Box with a coloured header strip (a draw.io swimlane)."""
        s.n += 1; mk = lambda **k: FancyBboxPatch((x + 3, y + 3), w - 6, h - 6, boxstyle="round,pad=3", **k); o = mk(fc="white", ec="none"); s.ax.add_patch(o); q = Rectangle((x, y), w, hh, fc=fill, ec=line, lw=.7); s.ax.add_patch(q); q.set_clip_path(o); s.ax.add_patch(mk(fc="none", ec=line, lw=.8))
        s.ax.text(x + w / 2, y + hh / 2, head, ha="center", va="center_baseline", fontsize=size, fontweight="bold", color="#1F2933", zorder=3)
        s.c.append(f'<mxCell id="n{s.n}" value="{html.escape(html.escape(head))}" style="swimlane;rounded=1;absoluteArcSize=1;arcSize=6;startSize={hh};html=1;fillColor={fill};swimlaneFillColor=#FFFFFF;strokeColor={line};strokeWidth=0.8;fontFamily=Times New Roman;fontSize={size};fontStyle=1;fontColor=#1F2933;collapsible=0;" vertex="1" parent="1"><mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')

    def person(s, x, y, h, label="", fill="#FFE6A8", line="#D6B656", size=7.2):
        """User logo: head and shoulders, h points high, label below."""
        w = h * .82; cx = x + w / 2; t = np.linspace(np.pi, 2 * np.pi, 40); s.ax.fill(cx + w / 2 * np.cos(t), y + h + h * .52 * np.sin(t), fc=fill, ec=line, lw=.8, zorder=5); s.ax.add_patch(Circle((cx, y + h * .23), h * .23, fc=fill, ec=line, lw=.8, zorder=6)); s.n += 1
        s.c.append(f'<mxCell id="n{s.n}" value="" style="shape=actor;html=1;fillColor={fill};strokeColor={line};strokeWidth=0.8;" vertex="1" parent="1"><mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')
        if label: tw = s.text_size(label, size, True)[0] + 4; s.box(cx - tw / 2, y + h + 1, tw, 10, label, "none", size=size, bold=True)

    def role(s, kind, x, y, h):
        """Person with the mark of a role: clinician (coat, stethoscope), nurse (cap), staff (headset, tie), researcher (glasses, flask), patient (gown, wrist band, heart), engineer (gear). x, y = top left, h = height."""
        K = "#1A1A1A"; w = h * .82; cx = x + w / 2; r = h * .23; hy = y + r; q = np.linspace(0, 2 * np.pi, 40); top = y + 2 * r; S = lambda *P: [(cx + u * h, y + v_ * h) for u, v_ in P]; skin = "#FFFFFF"
        body_ = dict(clinician="#FFFFFF", nurse="#BFE3DD", staff="#D9D3EE", researcher="#FFFFFF", patient="#CFE0F7", engineer="#FFD9A0")[kind]; s.person(x, y, h, "", body_, K); s.poly(np.c_[cx + r * np.cos(q), hy + r * np.sin(q)], skin, K, lw=.8, z=6.1)
        L = lambda P, col=K, lw=.8, z=7: s.poly(S(*P), line=col, lw=lw, z=z, close=False); F = lambda P, col, line=K, lw=.6, z=7: s.poly(S(*P), col, line, lw=lw, z=z); O = lambda u, v_, a, col, line=K, lw=.6, z=7.2: s.poly(np.c_[cx + u * h + a * h * np.cos(q), y + v_ * h + a * h * np.sin(q)], col, line, lw=lw, z=z)
        if kind == "clinician": F([(-.10, .50), (.10, .50), (0, .80)], "#7FB2E5"); L([(0, .80), (0, 1)]); t = np.linspace(0, np.pi, 20); L([(-.17, .53)] + [(-.17 * np.cos(a), .68 + .15 * np.sin(a)) for a in t] + [(.17, .53)], "#C0392B", .9, 7.3); O(.0, .85, .045, "#C0392B", "#C0392B", .4, 7.4)
        if kind == "nurse": F([(-.21, .10), (-.17, -.08), (.17, -.08), (.21, .10)], "#FFFFFF"); L([(-.05, .01), (.05, .01)], "#C0392B", 1.2); L([(0, -.04), (0, .06)], "#C0392B", 1.2); F([(-.09, .50), (.09, .50), (0, .64)], "#FFFFFF"); F([(.10, .76), (.25, .76), (.25, .90), (.10, .90)], "#FFFFFF")
        if kind == "staff": t = np.linspace(np.pi, 2 * np.pi, 24); L([(.25 * np.cos(a), .20 + .25 * np.sin(a)) for a in t], K, 1.1); [F([(u - .05, .15), (u + .05, .15), (u + .05, .31), (u - .05, .31)], "#4F77B5", lw=.5) for u in (-.24, .24)]; L([(.24, .31), (.20, .40), (.08, .41)], K, .8); F([(-.05, .50), (.05, .50), (.08, .82), (0, .92), (-.08, .82)], "#4F77B5")
        if kind == "researcher": [O(u, .22, .075, "#FFFFFF", K, .8) for u in (-.095, .095)]; L([(-.02, .22), (.02, .22)]); F([(-.10, .50), (.10, .50), (0, .72)], "#D9D3EE"); L([(0, .72), (0, 1)]); F([(.36, .55), (.46, .55), (.46, .72), (.58, 1.0), (.24, 1.0), (.36, .72)], "#FFFFFF", z=7.5); F([(.325, .82), (.495, .82), (.565, .985), (.255, .985)], "#7FC8A9", "none", z=7.6)
        if kind == "patient": F([(-.12, .50), (.12, .50), (0, .66)], skin); t = np.linspace(0, 2 * np.pi, 40); s.poly([(cx + h * (.0085 * 16 * np.sin(a) ** 3), y + h * (.83 - .0085 * (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)))) for a in t], "#E0506A", "none", z=7.2)
        if kind == "engineer":
            g = np.linspace(0, 2 * np.pi, 65)[:-1]; R_ = np.where((np.arange(64) // 4) % 2 == 0, .19, .14); s.poly(np.c_[cx + .30 * h + R_ * h * np.cos(g), y + .82 * h + R_ * h * np.sin(g)], "#8D99AE", K, lw=.6, z=7.5); O(.30, .82, .06, "#FFFFFF", z=7.6)
            t = np.linspace(np.pi, 2 * np.pi, 24); F([(.24 * np.cos(a), .15 + .22 * np.sin(a)) for a in t], "#F4B942"); L([(-.29, .15), (.29, .15)], K, 1.1)

    def heading(s, x, y, t, size=8.6): s.box(x, y, s.text_size(t, size, True)[0] + 7, 14, t, "#FFFFFF", bold=True, size=size, color="#3F6FBF", r=0, z=2)

    def line(s, pts, color="#64748B", arrow=True, dash=False, lw=.7, r=4.5):
        """Connector with right angles, rounded turns, draw.io classic arrowhead."""
        pts = [p for k, p in enumerate(pts) if not k or abs(p[0] - pts[k - 1][0]) + abs(p[1] - pts[k - 1][1]) > .01]
        for (a, b), (c, d) in zip(pts, pts[1:]): assert abs(a - c) < .01 or abs(b - d) < .01, f"{s.name}: slanted line {a, b, c, d}"
        P = [np.array(p, float) for p in pts]; L = 4.6; u = np.sign(P[-1] - P[-2]); end = P[-1] - u * L * .7 if arrow else P[-1]; V, C = [P[0]], [MPath.MOVETO]
        for k in range(1, len(P) - 1):
            a, b, c = P[k - 1], P[k], P[k + 1]; q = min(r, abs(b - a).sum() / (2 if k > 1 else 1), abs(c - b).sum() / (2 if k < len(P) - 2 else 1)); V += [b - np.sign(b - a) * q, b, b + np.sign(c - b) * q]; C += [MPath.LINETO, MPath.CURVE3, MPath.CURVE3]
        s.ax.add_patch(PathPatch(MPath(V + [end], C + [MPath.LINETO]), fc="none", ec=color, lw=lw, ls=(0, (4, 3)) if dash else "-", capstyle="butt", zorder=3))
        if arrow: n = np.array([-u[1], u[0]]) * 1.9; t = P[-1]; s.ax.fill(*zip(t, t - u * L + n, t - u * L * .7, t - u * L - n), color=color, lw=0, zorder=4)
        s.n += 1; mid = "".join(f'<mxPoint x="{a:.1f}" y="{b:.1f}"/>' for a, b in pts[1:-1])
        s.c.append(f'<mxCell id="e{s.n}" style="edgeStyle=none;rounded=1;curved=0;arcSize={2 * r:.0f};html=1;strokeColor={color};strokeWidth={lw};endArrow={"classic" if arrow else "none"};endFill=1;endSize=2.6;' + ("dashed=1;dashPattern=4 3;" if dash else "") + f'" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="{pts[0][0]:.1f}" y="{pts[0][1]:.1f}" as="sourcePoint"/><mxPoint x="{pts[-1][0]:.1f}" y="{pts[-1][1]:.1f}" as="targetPoint"/><Array as="points">{mid}</Array></mxGeometry></mxCell>')

    def side(s, x, y, w, h, tab, title, head, body_, color, size=7.8, r=6):
        """Layer with its name at 90 degrees on the left side (a draw.io vertical swimlane)."""
        s.n += 1; o = FancyBboxPatch((x + r, y + r), w - 2 * r, h - 2 * r, boxstyle=f"round,pad={r}", fc=body_, ec="none", zorder=1); s.ax.add_patch(o); q = Rectangle((x, y), tab, h, fc=head, ec="none", zorder=1.5); s.ax.add_patch(q); q.set_clip_path(o); t = title if "\n" in title else wrap(s, title, h - 7, size, True)
        tw, th = s.text_size(t, size, True)
        if tw > h - 3 or th > tab: print(f"CHECK {s.name}: side title '{title}' needs {tw:.0f}x{th:.0f}, has {h:.0f}x{tab:.0f}")
        s.ax.text(x + tab / 2, y + h / 2, t, ha="center", va="center", rotation=90, fontsize=size, fontweight="bold", color=color, linespacing=1.1, zorder=3)
        s.c.append(f'<mxCell id="n{s.n}" value="{html.escape(html.escape(t).replace(chr(10), "<br>"))}" style="swimlane;horizontal=0;rounded=1;absoluteArcSize=1;arcSize={2 * r};startSize={tab};whiteSpace=wrap;html=1;fillColor={head};swimlaneFillColor={body_};strokeColor=none;swimlaneLine=0;fontFamily=Times New Roman;fontSize={size};fontStyle=1;fontColor={color};collapsible=0;" vertex="1" parent="1"><mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')

    def disc(s, x, y, t, d=13, size=7.6, line="#4D4D4D"):
        """Numbered circle, centre at x, y."""
        s.n += 1; s.ax.add_patch(Circle((x, y), d / 2, fc="white", ec=line, lw=.9, zorder=8)); s.ax.text(x, y + .2, str(t), ha="center", va="center", fontsize=size, fontweight="bold", color="#1F2933", zorder=9)
        s.c.append(f'<mxCell id="n{s.n}" value="{t}" style="ellipse;aspect=fixed;html=1;fillColor=#FFFFFF;strokeColor={line};strokeWidth=0.9;fontFamily=Times New Roman;fontSize={size};fontStyle=1;fontColor=#1F2933;spacing=0;" vertex="1" parent="1"><mxGeometry x="{x - d / 2:.1f}" y="{y - d / 2:.1f}" width="{d}" height="{d}" as="geometry"/></mxCell>')

    def drum(s, x, y, w, h, t, fill, line, size=7.6, e=6):
        """Cylinder for a record store."""
        s.n += 1; a = np.linspace(0, np.pi, 40); X = np.concatenate([x + w / 2 + w / 2 * np.cos(a), x + w / 2 - w / 2 * np.cos(a)]); Y = np.concatenate([y + e - e * np.sin(a), y + h - e + e * np.sin(a)]); s.ax.fill(X, Y, fc=fill, ec=line, lw=.8, zorder=2); s.ax.plot(x + w / 2 + w / 2 * np.cos(a), y + e + e * np.sin(a), color=line, lw=.8, zorder=2)
        s.c.append(f'<mxCell id="n{s.n}" value="" style="shape=cylinder3;boundedLbl=1;backgroundOutline=1;size={e};html=1;fillColor={fill};strokeColor={line};strokeWidth=0.8;" vertex="1" parent="1"><mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>'); return t

    def stripes(s, P, gap=3.1):
        """The grey stripes for draw.io, as real lines clipped to the outline P (draw.io itself spaces its hatch too wide)."""
        P = np.array(P, float); path = MPath(np.vstack([P, P[:1]])); (x0, y0), (x1, y1) = P.min(0), P.max(0)
        for k in np.arange(x0 + y0 + gap, x1 + y1, gap):  # each stripe lies on x + y = k
            q = np.linspace(max(x0, k - y1), min(x1, k - y0), 160); on = np.r_[False, path.contains_points(np.c_[q, k - q], radius=-1e-6), False]; e = np.flatnonzero(np.diff(on.astype(int)))
            for a, b in zip(e[::2], e[1::2]):
                if b - a < 3: continue
                s.n += 1; a, b = q[a], q[b - 1]; s.c.append(f'<mxCell id="h{s.n}" style="endArrow=none;html=1;strokeColor=#9AA3B0;strokeWidth=0.8;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="{a:.1f}" y="{k - a:.1f}" as="sourcePoint"/><mxPoint x="{b:.1f}" y="{k - b:.1f}" as="targetPoint"/></mxGeometry></mxCell>')

    def shape(s, kind, x, y, w, h, t="", fill="#FFFFFF", line="#1A1A1A", size=8, bold=False, dash=False, e=8, dy=0, r=5):
        """The draw.io shapes of his published figures, with soft corners: hexagon (model), rhombus (decision), process (runs in a system), document (log), para (in and out), step (stage), ellipse (end)."""
        X, Y_ = x + w, y + h; q = np.linspace(0, 1, 40); a = np.linspace(0, 2 * np.pi, 80)
        P = dict(hexagon=[(x + e, y), (X - e, y), (X, y + h / 2), (X - e, Y_), (x + e, Y_), (x, y + h / 2)], rhombus=[(x + w / 2, y), (X, y + h / 2), (x + w / 2, Y_), (x, y + h / 2)], step=[(x, y), (X - e, y), (X, y + h / 2), (X - e, Y_), (x, Y_), (x + e, y + h / 2)], process=[(x, y), (X, y), (X, Y_), (x, Y_)], para=[(x + e, y), (X, y), (X - e, Y_), (x, Y_)],
                 ellipse=list(zip(x + w / 2 + w / 2 * np.cos(a), y + h / 2 + h / 2 * np.sin(a))), document=[(x, y), (X, y)] + list(zip(X - w * q, Y_ - e / 2 - e / 2 * np.sin(2 * np.pi * q))))[kind]
        s.n += 1; hs = dash == "hatch"
        if hs: s.ax.fill(*zip(*P), fc="#FFFFFF", ec="#9AA3B0", hatch="/" * 6, lw=0, zorder=1.5); fill, dash = "none", False
        kw = dict(fc=fill, ec=line, lw=.8, ls=(0, (4, 3)) if dash else "-", zorder=2)
        if kind in ("ellipse", "document", "step"): s.ax.fill(*zip(*P), joinstyle="round", **kw)
        else:
            V, C = [], []; N_ = len(P)
            for k in range(N_):
                A_, B_, D_ = (np.array(P[m % N_], float) for m in (k - 1, k, k + 1)); u, v = A_ - B_, D_ - B_; f = min(r, np.hypot(*u) / 2.2, np.hypot(*v) / 2.2); V += [B_ + u / np.hypot(*u) * f, B_, B_ + v / np.hypot(*v) * f]; C += [MPath.LINETO if k else MPath.MOVETO, MPath.CURVE3, MPath.CURVE3]
            s.ax.add_patch(PathPatch(MPath(V + [V[0]], C + [MPath.CLOSEPOLY]), **kw))
        if kind == "process": [s.ax.plot([u, u], [y, Y_], color=line, lw=.8, zorder=2.5) for u in (x + e, X - e)]
        st = dict(hexagon=f"shape=hexagon;perimeter=hexagonPerimeter2;fixedSize=1;size={e};rounded=1;arcSize={2 * r};absoluteArcSize=1;", rhombus=f"rhombus;rounded=1;arcSize={2 * r};absoluteArcSize=1;", step=f"shape=step;perimeter=stepPerimeter;fixedSize=1;size={e};", para=f"shape=parallelogram;perimeter=parallelogramPerimeter;fixedSize=1;size={e};rounded=1;arcSize={2 * r};absoluteArcSize=1;", process=f"shape=process;size={e / w:.3f};rounded=1;arcSize={2 * r};absoluteArcSize=1;", ellipse="ellipse;", document=f"shape=document;boundedLbl=1;size={e / h:.3f};")[kind]
        s.c.append(f'<mxCell id="n{s.n}" value="" style="{st}whiteSpace=wrap;html=1;fillColor={"#FFFFFF" if hs else fill};strokeColor={line};strokeWidth=0.8;' + ("dashed=1;dashPattern=4 3;" if dash else "") + f'" vertex="1" parent="1"><mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')
        if hs: s.stripes(P)
        if t: s.box(x, y + dy, w, h - (e if kind == "document" else 0), t, "none", size=size, bold=bold, z=3, ls=1.1)

    def brace(s, x, y, w, h, color="#1A1A1A"):
        """Curly bracket that opens to the right and points to the left."""
        m, k = y + h / 2, x + w / 2; r = w / 2; s.n += 1
        s.ax.add_patch(PathPatch(MPath([(x + w, y), (k, y), (k, y + r), (k, m - r), (k, m), (x, m), (k, m), (k, m + r), (k, y + h - r), (k, y + h), (x + w, y + h)], [1, 3, 3, 2, 3, 3, 3, 3, 2, 3, 3]), fc="none", ec=color, lw=.8, zorder=3))
        s.c.append(f'<mxCell id="n{s.n}" value="" style="shape=curlyBracket;rounded=1;html=1;strokeColor={color};strokeWidth=0.8;size=0.5;" vertex="1" parent="1"><mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')

    def poly(s, P, fill="none", line="none", alpha=1, lw=.8, z=1, close=True):
        """Free shape through the points P (for draw.io it is stored as a stencil)."""
        P = np.asarray(P, float); lo, hi = P.min(0), P.max(0); s.n += 1; s.ax.add_patch(PathPatch(MPath(np.vstack([P, P[:1]]) if close else P, closed=close), fc=fill, ec="none", alpha=alpha, lw=0, zorder=z)) if fill != "none" else None
        if line != "none": s.ax.add_patch(PathPatch(MPath(np.vstack([P, P[:1]]) if close else P, closed=close), fc="none", ec=line, lw=lw, alpha=1 if fill != "none" else alpha, joinstyle="round", capstyle="round", zorder=z + .1))
        q = (P - lo).round(1); w, h = np.maximum(hi - lo, .1); x = f'<shape w="{w:.1f}" h="{h:.1f}" aspect="variable" strokewidth="inherit"><foreground><path><move x="{q[0][0]}" y="{q[0][1]}"/>' + "".join(f'<line x="{u}" y="{v}"/>' for u, v in q[1:]) + ("<close/>" if close else "") + f'</path><{"fillstroke" if close else "stroke"}/></foreground></shape>'; k = zlib.compressobj(9, zlib.DEFLATED, -15); x = base64.b64encode(k.compress(quote(x, safe="").encode()) + k.flush()).decode()
        s.c.append(f'<mxCell id="n{s.n}" value="" style="shape=stencil({x});html=1;fillColor={fill};strokeColor={line};strokeWidth={lw};fillOpacity={100 * alpha:.0f};strokeOpacity={100 if fill != "none" else 100 * alpha:.0f};" vertex="1" parent="1"><mxGeometry x="{lo[0]:.1f}" y="{lo[1]:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')

    def label(s, x, y, t, rot=0, size=9, bold=False, italic=False, color="#1F2933", z=6):
        """Text centred at x, y and turned by rot degrees (counter-clockwise)."""
        s.n += 1; w, h = s.text_size(t, size, bold); s.ax.text(x, y, t, ha="center", va="center" if rot or "\n" in t else "center_baseline", rotation=rot, rotation_mode="anchor", fontsize=size, fontweight="bold" if bold else "normal", style="italic" if italic else "normal", color=color, linespacing=1.05, zorder=z)
        s.c.append(f'<mxCell id="n{s.n}" value="{html.escape(html.escape(t).replace(chr(10), "<br>"))}" style="text;html=1;align=center;verticalAlign=middle;rotation={-rot:.1f};fontFamily=Times New Roman;fontSize={size};fontStyle={int(bold) + 2 * int(italic)};fontColor={color};" vertex="1" parent="1"><mxGeometry x="{x - w / 2 - 4:.1f}" y="{y - h / 2 - 1:.1f}" width="{w + 8:.1f}" height="{h + 2:.1f}" as="geometry"/></mxCell>')

    def legend(s, x, y, items, size=6.8, right=None):
        """Row of small swatches. items = (text, fill, line, dashed). right = x where the row must end."""
        ws = [s.text_size(t, size, False)[0] + 17.5 for t, *_ in items]; hw = s.text_size("Legend", size + .6, True)[0] + 8; x = right - sum(ws) - hw if right else x; s.box(x, y, hw, 11, "Legend", "none", size=size + .6, bold=True, color="#3F6FBF", check=False); x += hw
        for (t, f, l, *d), w in zip(items, ws): s.box(x, y + 1.6, 11, 7.6, "", f, l, r=2, lw=.7, dash=d[0] if d else False); s.box(x + 9, y, w - 9, 11, t, "none", size=size, align="left", check=False); x += w

    def save(s):
        for sub, ext in (("", "pdf"), ("png", "png")): (FIG / sub).mkdir(parents=True, exist_ok=True); s.fig.savefig(FIG / sub / f"{s.name}.{ext}", dpi=300)
        plt.close(s.fig); body_ = "".join(s.c)
        (FIG / f"{s.name}.drawio").write_text(f'<mxfile host="app.diagrams.net"><diagram id="{s.name}" name="{s.name}"><mxGraphModel dx="900" dy="700" grid="1" gridSize="5" guides="1" arrows="1" page="1" pageScale="1" pageWidth="{s.w:.0f}" pageHeight="{s.h:.0f}" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>{body_}</root></mxGraphModel></diagram></mxfile>', encoding="utf-8")


def wrap(cv, t, w, size, bold=False):
    out, cur = [], ""
    for k in t.split():
        q = (cur + " " + k).strip()
        if cur and cv.text_size(q, size, bold)[0] > w: out.append(cur); cur = k
        else: cur = q
    return "\n".join(out + [cur])


# ---------------------------------------------------------------- PRISMA, same layout as the published draft
def prisma():
    """The standard PRISMA flow as the authors drew it. Only the numbers come from the sheet."""
    D = load("after"); E = D[D.status == "Excluded"]; n = D.source.value_counts(); dup = int((E.reason == "Duplicate").sum()); full = E[E.reason != "Duplicate"].reason.value_counts(); inc = int((D.status == "Included").sum()); assess = len(D) - dup; assert assess - full.sum() == inc
    c = Canvas(396, 372, "fig_prisma"); c.box(2, 2, 392, 15, "Identification of Studies via Databases", "#FFF4D6", bold=True, size=10.5, color="#6B5310", r=4); K = "#1A1A1A"
    for y, h, t in ((21, 122, "Identification"), (159, 146, "Screening"), (311, 56, "Included")): c.box(4, y, 14, h, t, "#D6EEF3", bold=True, size=10, rot=90, color="#415572", r=4)
    def card(x, y, w, h, head, lines, tot=None):
        c.lane(x, y, w, h, head, 13, "#EAEAEA", K, 8.2); c.box(x + 2, y + 13, w - 4, h - 13 - (14 if tot else 0), "\n".join(lines), "none", size=8.2, align="left" if len(lines) > 1 else "center", ls=1.18)
        if tot: c.line([(x, y + h - 14), (x + w, y + h - 14)], K, False); c.box(x, y + h - 14, w, 14, tot, "none", bold=True, size=8.4)
    nm = {"ArXiv": "arXiv", "MedRxiv": "medRxiv"}; xl, wl, xr, wr = 48, 138, 216, 170
    card(xl, 26, wl, 112, "Records identified from", [f"{i + 1}. {nm.get(k, k)} (n = {v})" for i, (k, v) in enumerate(n.items())], f"Total (n = {len(D)})")
    card(xr, 64, wr, 38, "Records removed before screening", [f"1. Duplicate records removed (n = {dup})", "2. Records removed for other reasons (n = 0)"])
    for y, a, p, b, q in ((166, "Records screened", assess, "Records excluded after title/abstract screening", 0), (206, "Reports sought for retrieval", assess, "Reports not retrieved", 0)): card(xl, y, wl, 26, a, [f"(n = {p})"]); card(xr, y, wr, 26, b, [f"(n = {q})"])
    card(xl, 259, wl, 26, "Reports assessed for eligibility", [f"(n = {assess})"]); card(xr, 244, wr, 56, "Reports excluded after full-text assessment", [f"{i + 1}. {k} (n = {full[k]})" for i, k in enumerate(["Not LLM-based", "Not agentic", "No system evaluated", "Out of scope"])]); card(xl, 326, wl, 26, "Studies included in systematic review", [f"(n = {inc})"])
    for a, b in ((138, 166), (192, 206), (232, 259), (285, 326)): c.line([(xl + wl / 2, a), (xl + wl / 2, b)], K, lw=.8, r=0)
    for y in (83, 179, 219, 272): c.line([(xl + wl, y), (xr, y)], K, lw=.8, r=0)
    c.save(); why = {s: str(rows("after")[s][53]) for s in E.sno}
    E.assign(why=E.sno.map(why))[["sno", "title", "year", "venue", "source", "reason", "why"]].sort_values(["reason", "sno"]).to_csv(OUT / "excluded_records.csv", index=False)
    pd.concat([n.rename("records").rename_axis("item").reset_index().assign(step="identified"), E.reason.value_counts().rename("records").rename_axis("item").reset_index().assign(step="removed"), pd.DataFrame([dict(item="Included", records=inc, step="included")])])[["step", "item", "records"]].to_csv(OUT / "prisma_counts.csv", index=False)


# ---------------------------------------------------------------- revised reference architecture
def architecture(A):
    """The full reference architecture.
    Laws become code, the code controls who may ask, what the model may see and what it may do. Evidence comes before release, and a named owner looks after the system.
    Grey italic numbers count the studies that have the part (for a law: that name it). Green is yes, red is no."""
    T = pd.read_csv(OUT / "results.csv"); v = lambda n: int(T[(T.id == "V01") & (T.name == n)].k1.iloc[0]); M = {q: v_ for q, v_ in MAINT.items() if q in set(A.sno)}; part = lambda k: sum(bool(set(k) & set(v_[1])) for v_ in M.values()); some = lambda k: "none" if not k else "1 study" if k == 1 else f"{k} studies"; law = lambda t: int(A.gov.map(lambda g: t in g).sum())
    W, H = 778, 462; c = Canvas(W, H, "fig_architecture", -58); K, GY, BL, NO, YES = "#1A1A1A", "#858585", "#6C8EBF", "#D62828", "#4E9A3F"; BLUE, PUR, RED, YEL, ORG, TEA, GRE, LIL = "#DCEBFD", "#E8DFF5", "#FAD9D7", "#FFF2CC", "#FFE9C9", "#D5F0EC", "#F0F0F0", "#F6F2FB"
    def two(x, y, w, t, sub, size=8.4): h = 9.7 * (t.count("\n") + 1); c.box(x, y, w, h, t, "none", size=size, z=4, ls=1.1); c.box(x, y + h - .5, w, 9.5, sub, "none", size=7.4, italic=True, color=GY, z=4)
    def lab(x, y, t, col=K, bg="#FFFFFF"): b = col != K; w = c.text_size(t, 7.9, b)[0] + 4; c.box(x - w / 2, y - 5, w, 10, t, bg, size=7.9, r=0, z=5, check=False, color=col, bold=b)
    txt = lambda x, y, t, col=K: lab(x, y, t, col, "none"); step = lambda x, y, t: c.disc(x, y, t, 12.4, 6.8); ln = lambda Q, dash=False, arrow=True: c.line(Q, K, arrow, dash, lw=.85, r=5); rbox = lambda x, y, w, h, f: c.box(x, y, w, h, "", f, K, r=5, lw=.8)
    def group(x, y, w, h, t, hx): c.box(x, y, w, h, "", "none", BL, dash=True, r=7, lw=.9); c.box(hx, y - 7, c.text_size(t, 9.8, True)[0] + 8, 14, t, "#FFFFFF", bold=True, size=9.8, color="#4F77B5", r=0, z=2)
    def chip(x, y, w, h, t, k=None, f=BLUE): c.box(x, y, w, h, "", f, K, r=4, lw=.7, z=2); n = 0 if k is None else 12; c.box(x + (1 if n else 0), y, w - n, h, t, "none", size=7.7, z=4, check=False); c.box(x + w - 14, y, 13, h, str(k), "none", size=7.4, italic=True, color=GY, z=4, check=False) if n else None
    def lane(x, y, w, h, t, f): c.side(x, y, w, h, 15, t, f, "#FFFFFF", K, size=8.4, r=6); c.box(x, y, w, h, "", "none", K, r=6, lw=.8)
    # who asks: every role sees and may do something else
    y = 160; c.box(-56, 32, 100, 268, "", "#F7F8FA", K, r=7, lw=1.1); c.box(-56, 34, 100, 13, "Users by Role", "none", size=9.6, bold=True)
    for k, (kind, t, sees, may) in enumerate((("clinician", "Clinician", "own patients", "order, approve"), ("nurse", "Nurse", "own ward", "chart, alert"), ("staff", "Office Staff", "bookings, bills", "book, message"), ("researcher", "Researcher", "no names", "study groups"), ("patient", "Patient", "own record", "ask, consent"))):
        yy = 50 + 49.6 * k; c.box(-52, yy, 92, 46, "", "#FFFFFF", K, r=5, lw=.8); c.role(kind, -48, yy + 11, 25); c.box(-24, yy + 4, 62, 12, t, "none", size=8.8, bold=True, align="left", check=False); [c.box(-24, yy + 16 + 13 * j, 62, 12, f"{w_} {u}", "none", size=7.4, italic=True, color="#5F6670", align="left", check=False) for j, (w_, u) in enumerate((("Sees", sees), ("May", may)))]
    # (A) governance row: laws, code, identity, limits
    group(64, 32, 651, 268, "(A) Governance Wrapper", 84); lane(78, 46, 256, 46, "Rules", RED); x = 97
    for t, k, w in (("HIPAA", "HIPAA", 44), ("GDPR", "GDPR", 42), ("EU AI Act", "EU AI Act", 50), ("National Law", "National privacy law", 58), ("FDA", "FDA", 34)): chip(x, 50, w, 17, t, law(k), RED); x += w + 1.4
    x = 97
    for t, k, w in (("Ethics Board", "IRB / ethics committee", 66), ("WHO", "WHO", 36), ("ISO, IEC", "ISO/IEC", 48), ("NIST AI RMF", "NIST AI RMF", 66)): chip(x, 71, w, 17, t, law(k), RED); x += w + 5
    c.shape("document", 366, 48, 62, 42, "", RED, e=8); two(366, 52, 62, "Rules as Code", some(v("Governance: rule implemented")), 8.2); ln([(334, 69), (366, 69)]); txt(349, 62, "Become")
    c.shape("para", 444, 49, 66, 36, "", RED, e=8); two(444, 53, 66, "Agent Identity", "one per agent"); rbox(522, 49, 58, 36, RED); two(522, 53, 58, "Limits", "time and cost"); rbox(640, 47, 72, 40, YEL); c.role("clinician", 645, 56, 20); two(665, 51, 46, "Named\nReviewer", "right role", 8.2); ln([(692, 87), (692, y - 35)])
    ln([(397, 86), (397, 104)], arrow=False); ln([(397, 104), (113, 104), (113, y - 20)]); ln([(200, 104), (200, y - 20)]); ln([(397, 104), (584, 104), (584, y - 21.5)]); lab(300, 104, "Policies"); ln([(477, 85), (477, 96), (425, 96), (425, 116)]); ln([(551, 85), (551, 104)], arrow=False)
    # the run
    c.shape("para", 78, y - 20, 72, 40, "", RED, e=9); two(78, y - 15, 72, "Access\nControl", "role, reason"); c.shape("process", 168, y - 20, 66, 40, "", RED, e=5); two(168, y - 15, 66, "PHI Filter", "hides names,"); c.box(168, y + 3.5, 66, 9.5, "IDs, dates", "none", size=7.4, italic=True, color=GY, z=4)
    c.box(254, 116, 202, 104, "", "none", "#A6A6A6", dash=True, r=6, lw=.8); c.box(268, 110, 56, 12, "Agent Core", "#FFFFFF", size=8.8, bold=True, color=GY, r=0, z=2)
    c.shape("hexagon", 260, 147, 58, 42, "LLM", PUR, e=12, size=10); c.brace(322, 125, 9, 86)
    for k, (t, n) in enumerate((("Planner", None), ("Memory", v("Agent core: retained memory")), ("Knowledge", None), ("Tools, API", None))): chip(334, 125 + 22.4 * k, 56, 18.8, t, n, LIL) if n is None else (c.box(334, 125 + 22.4 * k, 56, 18.8, "", LIL, K, r=4, lw=.7, z=2), c.box(335, 125 + 22.4 * k, 38, 18.8, t, "none", size=7.7, z=4, check=False), c.box(373, 125 + 22.4 * k, 16, 18.8, str(n), "none", size=7.4, italic=True, color=GY, z=4, check=False))
    for t, yy in (("Agent 1", 124), ("Agent N", 154)): c.shape("hexagon", 399, yy, 50, 18, t, PUR, e=7, size=7.6, r=3)
    c.box(414, 141, 20, 13, "...", "none", size=9, bold=True, rot=90, check=False); c.shape("document", 399, 181, 50, 34, "", ORG, e=6); c.box(399, 183, 50, 22, "Hand-Off\nRecord", "none", size=7.8, z=4, ls=1.05); ln([(424, 172), (424, 181)])
    rbox(482, y - 20, 56, 40, RED); two(482, y - 15, 56, "Verifier", "tied to proof"); c.box(482, y + 3.5, 56, 9.5, some(v("Agent core: verifier or critic")), "none", size=7.4, italic=True, color=GY, z=4)
    c.shape("rhombus", 562, y - 43, 88, 86, "", RED, r=7); c.box(562, y - 22, 88, 11, "Action Gate", "none", size=8.8, bold=True, z=4); c.box(562, y - 11, 88, 20, "This step and the\nwhole course safe?", "none", size=7.5, z=4, ls=1.05); c.box(562, y + 9, 88, 10, f"{v('Action gate: approval before acting')} ask first", "none", size=7.4, italic=True, color=GY, z=4)
    rbox(668, y - 35, 45, 70, YEL); c.role("clinician", 673, y - 31, 18); c.role("staff", 693, y - 31, 18); two(668, y - 8, 45, "Human\nReview", some(v("Human interface: escalation path")), 8.2)
    ln([(44, y), (82, y)]); txt(54, y - 13, "Ask"); step(55, y, "A1"); ln([(146, y), (168, y)]); ln([(234, y), (254, y)]); ln([(456, y), (482, y)]); txt(468, y - 7, "Draft"); step(468, y + 9.5, "A3"); ln([(510, y + 20), (510, 206), (456, 206)]); lab(485, 206, "Wrong", NO)
    ln([(538, y), (562, y)]); txt(549, y - 7, "Right", YES); step(549, y + 9.5, "A4"); ln([(606, y - 43), (606, 18), (-6, 18), (-6, 32)]); lab(290, 18, "Answer, in Words that Fit the Role"); step(440, 18, "A5"); ln([(650, y), (668, y)]); txt(658, y - 10, "No", NO); step(657, y + 11, "A6")
    # data, action and record
    r2 = 268; c.shape("document", 82, r2 - 19, 60, 40, "", BLUE, e=8); two(82, r2 - 17, 60, "Consent\nRegistry", some(v("Data and context: consent checked by the system")), 8.2); lane(166, r2 - 26, 94, 52, "Context", BLUE)
    for k, t in enumerate(("Records, Notes", "Images, Signals", "Patient Reports")): chip(184, r2 - 23 + 15.7 * k, 73, 14, t)
    c.shape("process", 281, r2 - 19, 64, 38, "", BLUE, e=5); two(281, r2 - 15, 64, "FHIR, HL7", "standard link", 8.2); c.box(281, r2 + 3.5, 64, 9.5, some(v("Data and context: standard interface")), "none", size=7.4, italic=True, color=GY, z=4)
    c.drum(385, r2 - 27, 68, 54, "", BLUE, K, e=6); two(385, r2 - 14, 68, "Clinical Systems", "EHR, orders,", 8.4); c.box(385, r2 + 4.5, 68, 9.5, "messages", "none", size=7.4, italic=True, color=GY, z=4)
    c.shape("process", 562, r2 - 19, 84, 38, "", TEA, e=9); two(562, r2 - 15, 84, "Execute", "least access", 9.4); c.box(562, r2 + 3.5, 84, 9.5, "IDs put back here", "none", size=7.4, italic=True, color=GY, z=4)
    for q in (6, 3, 0): c.shape("document", 664 + q, r2 - 17 - q, 42, 43, "", ORG, e=7)
    two(664, r2 - 15, 42, "Audit\nTrail", some(v("Governance: audit trail")), 8)
    ln([(40, r2), (82, r2)], True); lab(63, r2 - 8, "Agree"); ln([(142, r2), (166, r2)]); txt(154, r2 - 7, "Allow"); ln([(200, r2 - 26), (200, y + 20)]); lab(200, 226, "Context"); step(200, 206, "A2"); ln([(281, r2), (260, r2)]); ln([(385, r2), (345, r2)]); txt(365, r2 - 7, "New Data"); ln([(562, r2), (453, r2)]); lab(490, r2, "Write"); step(530, r2, "A8"); ln([(646, r2), (664, r2)], True); txt(655, r2 - 7, "Log")
    ln([(606, y + 43), (606, r2 - 19)]); lab(606, 211, "Yes, Low Risk", YES); step(594, 225, "A7"); ln([(684, y + 35), (684, 222), (634, 222), (634, r2 - 19)]); lab(662, 222, "Approve", YES)
    ln([(702, y + 35), (702, 236), (430, 236), (430, 220)], True); lab(520, 236, "Reject, with Reason", NO)
    # (B) evidence first
    b = 328; group(-55, b, 376, 106, "(B) Assurance Loop", 60); st = [("Benchmark,\nSimulation", v("Assurance: simulation or benchmark"), BLUE), ("Past Patient\nData", int(((A.real == 1) & (A.prosp != 1)).sum()), YEL), ("Shadow\nMode", 0, "#FFFFFF"), ("Prospective\nStudy", v("Assurance: prospective data"), YEL), ("Pilot", v("Assurance: pilot"), YEL)]; my = b + 44
    for i, (t, k, f) in enumerate(st): x = -50 + 61.6 * i; c.shape("step", x, my - 21, 64, 42, "", f, dash=False if k else "hatch", e=6); c.box(x + 9, my - 18, 48, 22, t, "none" if k else "#FFFFFF", size=7.6, z=4, ls=1.08); c.box(x + (5 if k else 19), my + 6, 56 if k else 28, 10, some(k), "none" if k else "#FFFFFF", size=7.4, italic=True, color=GY, z=4)
    ln([(260.4, my), (272, my)]); c.shape("rhombus", 272, my - 24, 45, 48, "Safe?", RED, size=8.8, r=6); ln([(294.5, my + 24), (294.5, my + 42), (-14, my + 42), (-14, my + 21)], True); lab(140, my + 42, "No, Back to the Start", NO)
    # (C) after release
    group(335, b, 380, 106, "(C) Maintenance", 540); cy = b + 44; lane(347, cy - 25, 84, 50, "Watch", TEA)
    mt = {q: v for q, v in MAINT.items() if q in set(A.sno)}; assert max(len(v[1]) for v in mt.values() if v[0] == 2) < 4  # nobody builds the whole loop
    c.box(500, b + 7.6, 16, 9, "", "#FFFFFF", K, r=2, dash="hatch"); c.box(517, b + 7, 198, 10, f"No study implemented all of it, {sum(v[0] == 2 for v in mt.values())} built or tested a part", "none", size=7.8, bold=True, align="left", check=False)
    for k, t in enumerate(("Performance", "Drift, Bias", "Use, Cost")): chip(364.5, cy - 22.4 + 15.2 * k, 64, 13.8, t, None, TEA)
    c.box(347, cy + 25.5, 84, 9.5, some(part("W")), "none", size=7.4, italic=True, color=GY, z=4); c.shape("rhombus", 451, cy - 23, 62, 46, "Problem?", RED, size=8.4, r=6); rbox(537, cy - 20, 56, 40, RED); two(537, cy - 16, 56, "Incident\nResponse", some(part("I")), 8.2); lane(617, cy - 25, 93, 50, "Update", TEA)
    for k, (t, n) in enumerate((("Guidelines", part("K")), ("Model, Code", part("S")), ("Laws, Rules", None))): chip(634.5, cy - 22.4 + 15.2 * k, 73, 13.8, t, n, TEA)
    c.role("engineer", 346, b + 79, 20); c.box(367, b + 85, 58, 12, "Named Owner", "none", size=8.2, bold=True, align="left", check=False); c.shape("ellipse", 438, b + 77, 58, 25, "", GRE); two(438, b + 79.5, 58, "Retire", some(part("R"))); c.shape("document", 552, b + 76, 70, 28, "", RED, e=6); two(552, b + 77, 70, "Breach Notice", "to patient, regulator", 8)
    c.drum(632, b + 77, 66, 27, "", BLUE, K, e=3.5); c.box(632, b + 83, 66, 10, "Every Version", "none", size=8, z=4); c.box(632, b + 93, 66, 9.5, some(part("V")), "none", size=7.4, italic=True, color=GY, z=4)
    ln([(317, my), (347, my)]); txt(328, my - 8, "Yes", YES); step(328, my + 9.5, "C1"); ln([(431, cy), (451, cy)]); ln([(513, cy), (537, cy)]); txt(524, cy - 7, "Yes", YES); step(524, cy + 9.5, "C2"); ln([(593, cy), (617, cy)]); txt(604, cy - 7, "Fix"); step(604, cy + 9.5, "C3")
    ln([(482, cy - 23), (482, b + 9), (412, b + 9), (412, cy - 25)]); lab(447, b + 9, "No", NO); ln([(583, cy + 20), (583, b + 76)]); ln([(542, cy + 20), (542, b + 89.5), (496, b + 89.5)], True); txt(518, b + 83, "Cannot Fix", NO); ln([(676, cy + 25), (676, b + 77)])
    ln([(665, b + 104), (665, b + 115), (-34, b + 115), (-34, my + 21)], True); lab(330, b + 115, "Test Again before Release"); step(430, b + 115, "C4"); ln([(685, r2 + 24), (685, 310), (374, 310), (374, cy - 25)], True); lab(530, 310, "Traces and Overrides of Every Run")
    LG = [("Data", BLUE, K), ("Model", PUR, K), ("Rule or Check", RED, K), ("Action, Upkeep", TEA, K), ("People, Patient Data", YEL, K), ("Record", ORG, K), ("In no Study", "#FFFFFF", K, "hatch")]; sp = "Side Path, such as Feedback or Log"; wl = c.text_size("Legend", 8, True)[0] + 8 + sum(c.text_size(t, 7.4, False)[0] + 17.5 for t, *_ in LG); wa = 26 + c.text_size(sp, 7.4, False)[0]; x = (-56 + 716 - wl - wa - 6) / 2
    c.legend(x, H - 11.5, LG, size=7.4); x += wl + 6; ln([(x, H - 6), (x + 20, H - 6)], True); c.box(x + 21, H - 11.5, wa, 11, sp, "none", size=7.4, align="left", check=False); c.save()


def main(): A = included("after"); OUT.mkdir(exist_ok=True); prisma(); architecture(A); print("Diagrams written.")


if __name__ == "__main__": main()
