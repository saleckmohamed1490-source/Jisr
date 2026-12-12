from logic import Config, Detector
cfg = Config(shelf=[[0,0],[100,0],[100,100],[0,100]], checkout=[[200,0],[300,0],[300,100],[200,100]],
             exit_line=[[0,500],[600,500]], outside_point=[300,600])
def walk(d, pid, steps):
    ev = []
    for foot, wr, dt in steps:
        ev.append(d.update(pid, foot, wr, dt))
    return "ALARM" in ev
at_shelf = [((50,150), [(50,50)], .5)]*3          # يده عند الرف 1.5ث
away = [((50,150), [(400,400)], .5)]
checkout = [((250,50), [], 1)]*4                   # 4ث عند الدفع
inside_door = [((300,450), [], .5)]
outside = [((300,550), [], .5)]
t = {}
t["أخذ ولم يدفع وخرج"] = walk(Detector(cfg), 1, at_shelf+away+inside_door+outside) is True
t["أخذ ودفع وخرج"]     = walk(Detector(cfg), 1, at_shelf+away+checkout+inside_door+outside) is False
t["لم يأخذ شيئًا وخرج"] = walk(Detector(cfg), 1, away+inside_door+outside) is False
t["مرّ يده عند الرف لحظة"] = walk(Detector(cfg), 1, [((50,150),[(50,50)],.2)]+away+inside_door+outside) is False
t["دفع ثم أخذ شيئًا آخر وخرج"] = walk(Detector(cfg), 1, at_shelf+checkout+at_shelf+away+inside_door+outside) is True
t["دخل من الخارج للداخل"] = walk(Detector(cfg), 1, outside+inside_door+at_shelf+away) is False
d = Detector(cfg); a = walk(d, 1, at_shelf+away+inside_door+outside); b = walk(d, 1, inside_door+outside+inside_door+outside)
t["إنذار واحد فقط لكل شخص"] = a and not b
for k, v in t.items(): print("✅" if v else "❌", k)
assert all(t.values())
