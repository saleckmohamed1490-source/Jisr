import com.cameraguard.app.GuardEngine;
import com.cameraguard.app.GuardEngine.Pt;
import java.util.*;

/** اختبار JVM خالص لمنطق الحارس الذاتي، بنفس سيناريوهات test_logic.py الخاصة بنسخة الحاسوب. */
public class GuardEngineTest {
    static int fails = 0;
    static void check(String n, boolean ok) { System.out.println((ok ? "✅ " : "❌ ") + n); if (!ok) fails++; }

    static List<Pt> poly(double... xy) {
        List<Pt> p = new ArrayList<>();
        for (int i = 0; i < xy.length; i += 2) p.add(new Pt(xy[i], xy[i + 1]));
        return p;
    }

    interface Step { void run(GuardEngine e, boolean[] alarmed); }
    static Step at(double fx, double fy, double wx, double wy, double dt) {
        return (e, a) -> { if (e.update(new Pt(fx, fy), List.of(new Pt(wx, wy)), dt)) a[0] = true; };
    }
    static Step noWrist(double fx, double fy, double dt) {
        return (e, a) -> { if (e.update(new Pt(fx, fy), List.of(), dt)) a[0] = true; };
    }

    static GuardEngine.Config cfg() {
        return new GuardEngine.Config(
            poly(0, 0, 100, 0, 100, 100, 0, 100),
            poly(200, 0, 300, 0, 300, 100, 200, 100),
            new Pt(0, 500), new Pt(600, 500), new Pt(300, 600));
    }

    static boolean walk(GuardEngine e, List<Step> steps) {
        boolean[] a = {false};
        for (Step s : steps) s.run(e, a);
        return a[0];
    }

    public static void main(String[] args) {
        List<Step> atShelf = List.of(at(50, 150, 50, 50, .5), at(50, 150, 50, 50, .5), at(50, 150, 50, 50, .5));
        List<Step> away = List.of(at(50, 150, 400, 400, .5));
        List<Step> checkout = List.of(noWrist(250, 50, 1), noWrist(250, 50, 1), noWrist(250, 50, 1), noWrist(250, 50, 1));
        List<Step> insideDoor = List.of(noWrist(300, 450, .5));
        List<Step> outside = List.of(noWrist(300, 550, .5));

        List<Step> s1 = new ArrayList<>(); s1.addAll(atShelf); s1.addAll(away); s1.addAll(insideDoor); s1.addAll(outside);
        check("أخذ ولم يدفع وخرج", walk(new GuardEngine(cfg()), s1));

        List<Step> s2 = new ArrayList<>(); s2.addAll(atShelf); s2.addAll(away); s2.addAll(checkout); s2.addAll(insideDoor); s2.addAll(outside);
        check("أخذ ودفع وخرج", !walk(new GuardEngine(cfg()), s2));

        List<Step> s3 = new ArrayList<>(); s3.addAll(away); s3.addAll(insideDoor); s3.addAll(outside);
        check("لم يأخذ شيئًا وخرج", !walk(new GuardEngine(cfg()), s3));

        List<Step> s4 = new ArrayList<>(); s4.add(at(50, 150, 50, 50, .2)); s4.addAll(away); s4.addAll(insideDoor); s4.addAll(outside);
        check("مرّ يده عند الرف لحظة", !walk(new GuardEngine(cfg()), s4));

        List<Step> s5 = new ArrayList<>(); s5.addAll(atShelf); s5.addAll(checkout); s5.addAll(atShelf); s5.addAll(away); s5.addAll(insideDoor); s5.addAll(outside);
        check("دفع ثم أخذ شيئًا آخر وخرج", walk(new GuardEngine(cfg()), s5));

        List<Step> s6 = new ArrayList<>(); s6.addAll(outside); s6.addAll(insideDoor); s6.addAll(atShelf); s6.addAll(away);
        check("دخل من الخارج للداخل", !walk(new GuardEngine(cfg()), s6));

        GuardEngine e = new GuardEngine(cfg());
        List<Step> a1 = new ArrayList<>(); a1.addAll(atShelf); a1.addAll(away); a1.addAll(insideDoor); a1.addAll(outside);
        boolean a = walk(e, a1);
        List<Step> a2 = new ArrayList<>(); a2.addAll(insideDoor); a2.addAll(outside); a2.addAll(insideDoor); a2.addAll(outside);
        boolean b = walk(e, a2);
        check("إنذار واحد فقط لكل شخص", a && !b);

        GuardEngine r = new GuardEngine(cfg());
        walk(r, s1);
        check("alarmed() يعكس الحالة قبل reset", r.isAlarmed());
        r.reset();
        check("reset() يسمح بإنذار جديد", walk(r, s1) && r.isAlarmed());

        System.exit(fails == 0 ? 0 : 1);
    }
}
