"""iPhone-style device frame (titanium edge, Dynamic Island, side buttons, iOS status bar) around a REAL app screenshot.
Screenshots are captured at 390x790 CSS px (capture.js) and sit under a 54px status bar => 390x844 screen (iPhone 14/15)."""
SB = ('<div class="sb"><span class="tm">9:41</span><i class="di"></i><span class="ics">'
      '<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>'
      '<svg viewBox="0 0 16 12"><path d="M8 2.2c2.4 0 4.6.9 6.2 2.5l1.3-1.3A10.6 10.6 0 0 0 8 .3 10.6 10.6 0 0 0 .5 3.4l1.3 1.3A8.7 8.7 0 0 1 8 2.2zm0 3.7c1.4 0 2.7.5 3.6 1.4l1.3-1.3A6.9 6.9 0 0 0 8 4a6.9 6.9 0 0 0-4.9 2l1.3 1.3c.9-.9 2.2-1.4 3.6-1.4zM8 9.6l2-2a2.8 2.8 0 0 0-4 0z"/></svg>'
      '<svg viewBox="0 0 27 12"><rect x=".5" y=".5" width="23" height="11" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="20" height="8" rx="2"/><path d="M25 4v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" opacity=".5"/></svg>'
      '</span></div>')
CSS = """<style>
.iph{position:absolute;width:var(--w);border-radius:calc(var(--w)*.165);padding:calc(var(--w)*.011);
 background:linear-gradient(135deg,#d9dbe0 0%,#7d8087 18%,#3a3c41 50%,#8b8e95 82%,#e3e5ea 100%);
 box-shadow:0 60px 140px rgba(0,0,0,.75),0 20px 40px rgba(0,0,0,.5),inset 0 0 2px rgba(255,255,255,.6)}
.iph .bz{background:#000;border-radius:calc(var(--w)*.155);padding:calc(var(--w)*.024)}
.iph .scr{position:relative;width:100%;aspect-ratio:390/844;border-radius:calc(var(--w)*.13);overflow:hidden;background:#0A0B0D;container-type:inline-size}
.iph .scr>img{position:absolute;left:0;top:calc(100cqw*54/390);width:100%}
.iph .sb{position:absolute;left:0;right:0;top:0;height:calc(100cqw*54/390);display:flex;align-items:center;justify-content:space-between;padding:calc(100cqw*.035) calc(100cqw*.085) 0;color:#fff;direction:ltr;font-family:Inter,sans-serif;font-weight:700;font-size:calc(100cqw*.044);z-index:3}
.iph .sb .ics{display:flex;gap:calc(100cqw*.015);align-items:center}.iph .sb svg{height:calc(100cqw*.03);fill:currentColor}
.iph .di{position:absolute;left:50%;top:calc(100cqw*.028);width:calc(100cqw*.32);height:calc(100cqw*.094);margin-left:calc(100cqw*-.16);background:#000;border-radius:999px}
.iph .gl{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(115deg,rgba(255,255,255,.10) 0%,rgba(255,255,255,0) 32%);pointer-events:none;z-index:4}
.iph .btn{position:absolute;width:calc(var(--w)*.012);border-radius:3px;background:linear-gradient(90deg,#55585e,#a7aab0)}
</style>"""
def iphone(src, left, top, w, rot=0, extra=''):
    b = (f'<i class="btn" style="left:calc(var(--w)*-.009);top:calc(var(--w)*.34);height:calc(var(--w)*.06)"></i>'
         f'<i class="btn" style="left:calc(var(--w)*-.009);top:calc(var(--w)*.47);height:calc(var(--w)*.11)"></i>'
         f'<i class="btn" style="left:calc(var(--w)*-.009);top:calc(var(--w)*.61);height:calc(var(--w)*.11)"></i>'
         f'<i class="btn" style="right:calc(var(--w)*-.009);top:calc(var(--w)*.52);height:calc(var(--w)*.17)"></i>')
    return (f'<div class="iph" style="--w:{w}px;left:{left}px;top:{top}px;transform:rotate({rot}deg){extra}">{b}'
            f'<div class="bz"><div class="scr">{SB}<img src="{src}"><div class="gl"></div></div></div></div>')
