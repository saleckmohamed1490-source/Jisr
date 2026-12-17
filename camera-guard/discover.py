"""البحث عن كاميرات الشبكة المحلية: WS-Discovery (ONVIF) + فحص منفذ RTSP + تجربة المسارات الشائعة.
لا يُجرَّب إلا عناوين خاصة داخل نفس الشبكة، ولا تُخمَّن كلمات مرور: تُستعمل فقط التي يكتبها المستخدم."""
import concurrent.futures as cf, ipaddress, re, socket, threading, time, uuid
from urllib.parse import quote

PORTS = (554, 8554)
PATHS = ["/", "/stream1", "/live/ch0", "/Streaming/Channels/101", "/h264/ch1/main/av_stream",
         "/cam/realmonitor?channel=1&subtype=0", "/11", "/onvif1", "/live", "/ch0_0.264",
         "/user=admin_password=_channel=1_stream=0.sdp", "/video1", "/h264Preview_01_main"]


def local_net():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1)); ip = s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()
    a = ipaddress.ip_address(ip)
    return ipaddress.ip_network(f"{ip}/24", strict=False) if a.is_private else None


def local_ip():
    """عنوان هذا الحاسوب في الشبكة المحلية (ليُعطى للهاتف ليتصل به)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1)); return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


def hosts_of(net):
    return [str(h) for h in net.hosts()]


def is_private(ip):
    try:
        a = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return a.is_private


def wsd_probe(timeout=2.0):
    """ONVIF WS-Discovery: يرجع {ip: اسم}"""
    msg = ('<?xml version="1.0" encoding="UTF-8"?><e:Envelope xmlns:e="http://www.w3.org/2003/05/soap-envelope" '
           'xmlns:w="http://schemas.xmlsoap.org/ws/2004/08/addressing" xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery">'
           f'<e:Header><w:MessageID>uuid:{uuid.uuid4()}</w:MessageID><w:To>urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To>'
           '<w:Action>http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action></e:Header>'
           '<e:Body><d:Probe><d:Types>dn:NetworkVideoTransmitter</d:Types></d:Probe></e:Body></e:Envelope>').encode()
    found = {}
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.settimeout(0.5); s.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 2)
        s.sendto(msg, ("239.255.255.250", 3702))
        end = time.time() + timeout
        while time.time() < end:
            try:
                data, addr = s.recvfrom(65535)
            except socket.timeout:
                continue
            except OSError:
                break
            t = data.decode("utf8", "ignore")
            m = re.search(r"onvif://www\.onvif\.org/(?:name|hardware)/([^\s<]+)", t)
            found[addr[0]] = m.group(1).replace("%20", " ") if m else ""
    except OSError:
        pass
    finally:
        s.close()
    return found


def port_open(ip, port, timeout=0.5):
    try:
        with socket.create_connection((ip, port), timeout=timeout):
            return True
    except OSError:
        return False


def rtsp_request(ip, port, method, path, timeout=2.0):
    """يرجع (كود الحالة) أو None"""
    try:
        with socket.create_connection((ip, port), timeout=timeout) as s:
            s.settimeout(timeout)
            s.sendall(f"{method} rtsp://{ip}:{port}{path} RTSP/1.0\r\nCSeq: 1\r\nUser-Agent: cg\r\nAccept: application/sdp\r\n\r\n".encode())
            d = s.recv(2048).decode("latin1", "ignore")
        m = re.match(r"RTSP/1\.\d (\d{3})", d)
        return int(m.group(1)) if m else None
    except OSError:
        return None


def open_ok(url, timeout=7.0):
    """يتحقق بقراءة إطار واحد عبر OpenCV (بمهلة)"""
    import os
    os.environ.setdefault("OPENCV_FFMPEG_CAPTURE_OPTIONS", "rtsp_transport;tcp|stimeout;5000000")
    res = []

    def run():
        try:
            import cv2
            cap = cv2.VideoCapture(url)
            ok, _ = cap.read(); cap.release(); res.append(bool(ok))
        except Exception:
            res.append(False)
    t = threading.Thread(target=run, daemon=True); t.start(); t.join(timeout)
    return bool(res and res[0])


def probe_host(ip, port, user="", pw="", verify=open_ok):
    if rtsp_request(ip, port, "OPTIONS", "/") is None:
        return None
    needs_login, paths_401 = False, []
    for p in PATHS:
        st = rtsp_request(ip, port, "DESCRIBE", p)
        if st == 200:
            return {"ip": ip, "port": port, "status": "ready", "url": f"rtsp://{ip}:{port}{p}"}
        if st in (401, 403):
            needs_login = True; paths_401.append(p)
    if needs_login and user:
        cred = f"{quote(user, safe='')}:{quote(pw, safe='')}@"
        for p in paths_401:
            url = f"rtsp://{cred}{ip}:{port}{p}"
            if verify(url):
                return {"ip": ip, "port": port, "status": "ready", "url": url}
        return {"ip": ip, "port": port, "status": "badlogin", "url": ""}
    if needs_login:
        return {"ip": ip, "port": port, "status": "login", "url": ""}
    return {"ip": ip, "port": port, "status": "unknown", "url": ""}


def scan(hosts=None, ports=PORTS, user="", pw="", progress=None, wsd=wsd_probe, verify=open_ok, workers=48):
    """يرجع قائمة الكاميرات. progress(found_list, done, total) اختياري."""
    onvif = wsd() if wsd else {}
    if hosts is None:
        net = local_net()
        hosts = hosts_of(net) if net else []
    hosts = [h for h in hosts if is_private(h)]
    total, done, out = len(hosts), 0, []
    with cf.ThreadPoolExecutor(workers) as ex:
        futs = {ex.submit(lambda h=h: [pt for pt in ports if port_open(h, pt)]): h for h in hosts}
        open_ports = {}
        for f in cf.as_completed(futs):
            done += 1
            r = f.result()
            if r: open_ports[futs[f]] = r[0]
            if progress: progress(out, done, total)
    with cf.ThreadPoolExecutor(8) as ex:
        for r in ex.map(lambda kv: probe_host(kv[0], kv[1], user, pw, verify), open_ports.items()):
            if r:
                r["onvif"] = r["ip"] in onvif; r["name"] = onvif.get(r["ip"], "")
                out.append(r)
    for ip, name in onvif.items():       # ONVIF بلا RTSP على المنافذ المعروفة
        if is_private(ip) and not any(o["ip"] == ip for o in out) and (not hosts or ip in hosts):
            out.append({"ip": ip, "port": 0, "status": "unknown", "url": "", "onvif": True, "name": name})
    if progress: progress(out, total, total)
    return sorted(out, key=lambda o: tuple(int(x) for x in o["ip"].split(".")))
