import json,base64,hashlib,threading,http.server,re,sys,os
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
import os
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=A,**k)
    def log_message(s,*a): pass
Q.extensions_map={**Q.extensions_map,'.mjs':'text/javascript','.webmanifest':'application/manifest+json','.wasm':'application/wasm'}
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=srv.serve_forever,daemon=True).start()
import os as _o;_o.environ['NO_PROXY']='127.0.0.1,localhost'
U=f'http://127.0.0.1:{srv.server_port}/'
# Nachgebautes GitHub
from reportlab.pdfgen import canvas
import io
def pdf(t):
    b=io.BytesIO();c=canvas.Canvas(b)
    for i in(1,2,3): c.setFont('Helvetica',40);c.drawString(80,700,f'{t} Seite {i}');c.showPage()
    c.save();return b.getvalue()
R={'lp/daten':{'README.md':b'x'},'lp/mathe':{'1. Klasse/Potenzen/2_ganze_exponenten_theorie.pdf':pdf('Theorie'),'1. Klasse/Potenzen/2_ganze_exponenten_arbeitsblatt.pdf':pdf('AB'),'1. Klasse/Potenzen/2_ganze_exponenten_musterloesungen.pdf':pdf('ML'),'2. Klasse/Übung/prüfung_a.pdf':pdf('P'),'x/folie.pptx':b'PK'}}
sh=lambda b:hashlib.sha1(b).hexdigest()
LOG=[];MODUS={'netz':True,'traege':False}
def gh(route):
    q=route.request;w=unquote(q.url.split('api.github.com')[1].split('?')[0]);m=q.method
    if not MODUS['netz']: return route.abort()
    LOG.append((m,w));H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'}
    def j(o,s=200): route.fulfill(status=s,headers=H,content_type='application/json',body=json.dumps(o))
    if m=='OPTIONS': return route.fulfill(status=204,headers=H)
    if q.headers.get('authorization')!='Bearer github_pat_ok': return j({},401)
    x=re.match(r'/repos/([^/]+/[^/]+)(.*)',w);r,p=x[1],x[2]
    if r not in R: return j({},404)
    D=R[r]
    if p=='': return j({'default_branch':'main','private':True,'permissions':{'push':True}})
    if p.startswith('/git/trees'): return j({'truncated':False,'tree':[{'type':'blob','path':k,'sha':sh(v)} for k,v in D.items()]})
    if p.startswith('/git/blobs/'):
        for v in D.values():
            if sh(v)==p[11:]: return route.fulfill(status=200,headers=H,body=v)
        return j({},404)
    f=p[len('/contents/'):]
    if m=='GET': return j({'sha':sh(D[f])}) if f in D else j({},404)
    b=json.loads(q.post_data)
    if (f in D and b.get('sha')!=sh(D[f])) or (f not in D and b.get('sha')): return j({},409)
    if m=='PUT': D[f]=base64.b64decode(b['content']);return j({'content':{'sha':sh(D[f])}})
    if m=='DELETE': del D[f];return j({})
F=[];n=0
def warte(g,x):
    for _ in range(60):
        if g.evaluate(x): return
        g.wait_for_timeout(100)
    raise Exception('warten: '+x)
def ok(t,b,z=''):
    global n;n+=1
    if not b: F.append(t);print('FEHLER',t,z)
JETZT="const F0=Date,J=new F0(2027,0,4,9,0).getTime(),S0=F0.now();window.Date=class extends F0{constructor(...a){a.length?super(...a):super(J+F0.now()-S0)}static now(){return J+F0.now()-S0}};"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/opt/pw-browsers/chromium')
    def geraet(w=1180,h=820,touch=False):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,permissions=['clipboard-read','clipboard-write']);c.add_init_script(JETZT);c.route('https://api.github.com/**',gh);c.set_default_timeout(5000);g=c.new_page();g.err=[]
        g.on('pageerror',lambda e:g.err.append(str(e)));g.on('console',lambda m:m.type=='error' and 'net::' not in m.text and 'status of' not in m.text and g.err.append(m.text));return g
    def anm(g,tok='github_pat_ok'): g.goto(U);g.fill('#a-repo','lp/daten');g.fill('#a-token',tok);g.click('text=Verbinden')
    def ruhe(g): g.wait_for_timeout(1500);warte(g,"document.querySelector('#stand')?.dataset.s!=='gleicht'")
    def breit(g,t): x=g.evaluate("[document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('.kk,.kk *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX!='visible'&&e.tagName!='INPUT'&&!e.matches('.wisch')).map(e=>e.className)]");ok('breit '+t,x[0]<=0 and len(x)==1,x)
    B=lambda s:os.path.join('/tmp',s+'.png')
    g=geraet();g.goto(U);g.screenshot(path=B('0-anmelden'))
    anm(g,'falsch');g.wait_for_selector('.fehler');ok('falscher Schluessel','stimmt nicht' in g.inner_text('.fehler'))
    g.fill('#a-token','github_pat_ok');g.click('text=Verbinden');g.wait_for_selector('.woche');ok('leer',g.locator('.lek,.todo').count()==0);g.screenshot(path=B('1-leer'))
    # Klasse und Fach aus der Lektion heraus
    g.mouse.click(200,300);g.wait_for_selector('.kk');ok('Zeit aus Tippstelle',g.input_value('[data-f=beginn]')=='09:55',g.input_value('[data-f=beginn]'));ok('Tag',g.input_value('[data-f=datum]')=='2027-01-04',g.input_value('[data-f=datum]'))
    g.fill('#f-titel','Ganze Exponenten');g.click('text=Neue Klasse');g.fill('#f-titel','1A');g.click('text=Neues Fach');g.fill('#f-titel','Mathematik');g.fill('#f-repo','mathe');g.fill('#f-projektname','GF Mathe');g.fill('#f-projekt','https://claude.ai/code/project/chan_x?overviewTab=threads');g.click('.chip:has-text("Tafelbild")');g.screenshot(path=B('2-fach'));breit(g,'fach');g.click('text=Sichern')
    g.screenshot(path=B('3-klasse'));g.click('text=Sichern');ok('Thema behalten',g.input_value('#f-titel')=='Ganze Exponenten');g.click('text=Jede Woche');g.screenshot(path=B('4-lektion'));breit(g,'lektion');g.click('text=Eintragen')
    ok('Lektion da',g.locator('.lek:not(.plan)').count()==1);ruhe(g);ok('Dateien',{'klassen/1a.md','faecher/mathematik.md'}<=set(R['lp/daten']) and any(k.startswith('lektionen/') for k in R['lp/daten']),list(R['lp/daten']))
    g.click('[aria-label="Eine Woche weiter"]');ok('Stundenplan',g.locator('.lek.plan').count()==1);g.click('.lek.plan');g.click('text=Fällt aus');ok('faellt aus',g.locator('.lek.plan').count()==0);g.click('text=Rückgängig');ok('doch nicht',g.locator('.lek.plan').count()==1);g.click('[data-n="0"]')
    # Punkte
    ok('vier warten',g.locator('.pk.wartet').count()==4);g.click('[aria-label^="Theorie"]');ok('gesperrt','Zuerst braucht' in g.inner_text('.kk'));g.click('text=Zur Lektionsplanung');g.fill('#f-ziele','Was ist 2 hoch minus 1?');g.click('.kk .chip:text-is("Schluss")')
    ok('Text bleibt',g.input_value('#f-ziele').startswith('Was'));g.set_input_files('#anhang',[{'name':'Buchseite 12.png','mimeType':'image/png','buffer':b'abc'}]);g.screenshot(path=B('5-planung'));breit(g,'planung');g.click('text=Chat starten');g.wait_for_selector('.kk a.gelb');t=g.inner_text('#auftrag');g.screenshot(path=B('6-chat'))
    ok('Auftrag',all(x in t for x in['Plane die Lektion «Ganze Exponenten» für die 1A. Montag, 4.1., 95 Minuten.','Lernziele: Was ist','Kahoot: am Schluss','Material-Repo: mathe','Dateien: eingang/2027-01-04_1a_ganze-exponenten/Buchseite 12.png']),t);ok('Anhang im Repo','eingang/2027-01-04_1a_ganze-exponenten/Buchseite 12.png' in R['lp/mathe'])
    ok('Link',g.get_attribute('.kk a.gelb','href')=='https://claude.ai/code/project/chan_x');g.context.route('https://claude.ai/**',lambda r:r.fulfill(body='ok'))
    with g.context.expect_page() as pg: g.click('.kk a.gelb')
    pg.value.close();ok('Zwischenablage',g.evaluate('navigator.clipboard.readText()')==t)
    g.click('.kk >> text=Zurück');ok('Entwurf bleibt',g.input_value('#f-ziele').startswith('Was'));g.click('text=Planung steht');g.click('text=Weiter: Theorie');g.click('text=Datei verknüpfen');g.wait_for_selector('#treffer button');ok('bester Treffer','theorie' in g.locator('#treffer button').first.inner_text(),g.locator('#treffer button').first.inner_text());g.screenshot(path=B('7-datei'));breit(g,'datei')
    g.fill('#such','uebung');ok('Suche',g.locator('#treffer button').count()==1);g.fill('#such','');g.locator('#treffer button').first.click();g.screenshot(path=B('8-voll'))
    g.click('.datei');g.wait_for_selector('canvas');warte(g,"document.querySelector('canvas').width>100");ok('3 Seiten',g.locator('canvas').count()==3);g.wait_for_timeout(400);g.screenshot(path=B('9-blatt'));g.click('[aria-label=Grösser]');g.wait_for_timeout(400);g.keyboard.press('Escape');g.keyboard.press('Escape')
    for m in('Arbeitsblatt','Lösungen','Tafelbild'):
        g.click(f'.pkn [aria-label^="{m}"]');g.click('text=Datei verknüpfen');g.wait_for_selector('#treffer button')
        if m=='Tafelbild': g.click('text=Ohne Datei abhaken')
        else: g.locator('#treffer button').first.click()
        g.click('[aria-label=Schliessen]')
    ok('bereit',g.locator('.lek.bereit').count()==1)
    # Todos
    for a,t in(('todo','Prüfung korrigieren'),('merken','Laptops: "reservieren" # wichtig')):
        g.click('.neuz');g.click(f'.arten [data-art={a}]');g.fill('#f-titel',t);g.click('.kk .chip:has-text("1A")');g.click('.kk .chip:text-is("Do")');
        if a=='todo': g.screenshot(path=B('10-todo'))
        g.click('text=Eintragen')
    ok('2 Todos',g.locator('.todo').count()==2);g.locator('.hk').first.click();ok('erledigt',g.locator('.todo.fertig').count()==1);ruhe(g)
    # zweites Geraet
    h=geraet(390,844,True);anm(h);h.wait_for_selector('.lek.bereit');h.wait_for_selector('.todo');h.wait_for_timeout(300);ok('Text heil','Laptops: "reservieren" # wichtig' in h.inner_text('.todos'),h.inner_text('.todos'));h.screenshot(path=B('11-iphone'),full_page=True);breit(h,'iphone')
    h.click('.pkn button >> nth=1');h.screenshot(path=B('12-iphone-karte'));breit(h,'iphone karte');h.click('[aria-label=Schliessen]')
    # gleichzeitige Aenderung: eines Titel, anderes Haken
    MODUS['netz']=False;h.locator('.todo:not(.fertig) .hk').click();h.wait_for_timeout(1600);ok('Offline-Hinweis','1 Änderung wartet' in h.inner_text('#stand'),h.inner_text('#stand'))
    MODUS['netz']=True;g.locator('.todo.merken .tt').click();g.fill('#f-titel','Laptops holen');g.click('text=Sichern');ruhe(g)
    h.evaluate("dispatchEvent(new Event('online'))");ruhe(h);h.wait_for_timeout(500);x=[v.decode() for k,v in R['lp/daten'].items() if k.startswith('todos/') and 'aptops' in k][0];ok('zusammengefuehrt','Laptops holen' in x and 'erledigt: ja' in x,x);ok('angezeigt','Laptops holen' in h.inner_text('.todos'))
    # Loeschen und Rueckgaengig
    g.click('.ganz');g.screenshot(path=B('13-lektion'));breit(g,'lektionskarte');g.click('.kk >> text=Löschen');ok('weg',g.locator('.lek:not(.plan)').count()==0);ruhe(g);ok('im Repo weg',not any(k.startswith('lektionen/') for k in R['lp/daten']));g.click('text=Rückgängig');ok('zurueck',g.locator('.lek.bereit').count()==1);ruhe(g);ok('im Repo zurueck',any(k.startswith('lektionen/') for k in R['lp/daten']))
    # Kapitel mit Themen und Zeitraum
    def tippe(*a):
        for t in a: g.fill('#f-neuthema',t);g.keyboard.press('Enter')
    chips=lambda: g.locator('.themen .chip').all_inner_texts()
    kap=lambda: [v.decode() for k,v in R['lp/daten'].items() if k.startswith('kapitel/')]
    g.click('.plus');g.click('.arten [data-art=kapitel]');ok('Kapitel leer','Noch keine Kapitel' in g.inner_text('.kk'));g.click('text=Neues Kapitel');g.fill('#f-titel','Potenzen');tippe('Natürliche Exponenten','','Ganze Exponenten ','Wurzeln: Einstieg','Wurzeln: Einstieg');ok('einzeln',g.locator('.tht').count()==3 and g.evaluate("document.activeElement.id")=='f-neuthema')
    g.fill('[data-f="von klassen/1a"]','2027-01-04');g.click('text=Sichern');ok('Ende fehlt','fehlt noch das Ende' in g.inner_text('.fehler'));g.fill('[data-f="bis klassen/1a"]','2027-01-15');g.screenshot(path=B('16-kapitel'));breit(g,'kapitel');g.click('text=Sichern')
    ok('Liste','4.1. bis 15.1.' in g.inner_text('.kliste'),g.inner_text('.kk'));g.click('text=Neues Kapitel');g.fill('#f-titel','Vektoren');g.fill('#f-neuthema','Pfeile');g.click('text=Sichern');g.screenshot(path=B('17-kapitelliste'));breit(g,'kapitelliste');ok('ohne Zeitraum','Noch kein Zeitraum' in g.inner_text('.kliste'));g.click('[aria-label=Schliessen]')
    ruhe(g);ok('Kapiteldatei',any('zeit-1a: 2027-01-04 bis 2027-01-15' in x and x.count('  - ')==3 for x in kap()),kap())
    g.click('[aria-label="Eine Woche weiter"]');ok('Kapitel in der Woche','Potenzen' in g.inner_text('.lek.plan'));g.click('.lek.plan');ok('nur Themen des Kapitels',chips()==['Natürliche Exponenten','Ganze Exponenten','Wurzeln: Einstieg'],chips());g.screenshot(path=B('18-themen'));breit(g,'themen')
    g.click('.themen .chip >> nth=0');ok('Thema gesetzt',g.inner_text('.fest').startswith('Natürliche Exponenten') and g.locator('.themen').count()==0);g.screenshot(path=B('23-fest'));g.click('[aria-label="Natürliche Exponenten entfernen"]');ok('Thema weg',g.input_value('#f-titel')=='' and len(chips())==3);g.click('.themen .chip >> nth=0');g.click('text=Eintragen');ruhe(g);ok('Lektion kennt Kapitel',any('kapitel: kapitel/mathematik-potenzen' in v.decode() for k,v in R['lp/daten'].items() if k.startswith('lektionen/')))
    g.click('.ganz');ok('Kapitel auf der Karte','Potenzen' in g.inner_text('.zumkap'));g.click('text=Bearbeiten');ok('Bearbeiten behaelt',g.locator('.kk [aria-pressed=true]:has-text("Potenzen")').count()==1);g.click('[aria-label=Schliessen]')
    # neues Thema, Ohne, anderes Kapitel
    def neuam(t,titel=None):
        g.click('.plus');g.click('.kk .chip:has-text("1A")');g.click(f'.kk .chip:text-is("{t}")')
    neuam('Di');ok('Benutztes zuletzt',chips()==['Ganze Exponenten','Wurzeln: Einstieg','Natürliche Exponenten'] and g.locator('.chip.war').count()==1,chips())
    g.fill('#f-titel','Repetition');g.click('text=Eintragen');ruhe(g);ok('neues Thema im Kapitel',any('  - Repetition' in x for x in kap()));g.click('text=Nicht aufnehmen');ruhe(g);ok('doch nicht aufgenommen',not any('Repetition' in x for x in kap()))
    neuam('Mi');g.click('text=Anderes');g.click('.kk .chip:text-is("Vektoren")');ok('anderes Kapitel',chips()==['Pfeile'],chips());g.click('text=Anderes');g.click('.kk .chip:text-is("Ohne")');ok('ohne Kapitel',chips()==[]);g.fill('#f-titel','Prüfung');g.click('text=Eintragen');ruhe(g);ok('Pruefung ohne Kapitel',not any('Prüfung' in x for x in kap()))
    # Ueberschneidung und Verschieben
    def auf(name): g.click('.plus');g.click('.arten [data-art=kapitel]');g.click(f'.kliste button:has-text("{name}")')
    auf('Vektoren');g.fill('[data-f="von klassen/1a"]','2027-01-11');g.fill('[data-f="bis klassen/1a"]','2027-01-22');g.click('text=Sichern');g.click('[aria-label=Schliessen]')
    neuam('Do');ok('beide Kapitel','Pfeile' in chips() and 'Ganze Exponenten' in chips(),chips());g.fill('#f-titel','Neu');g.click('text=Eintragen');ok('Kapitel noetig','Wähle noch das Kapitel' in g.inner_text('.fehler'));g.click('.themen .chip:text-is("Pfeile")');g.screenshot(path=B('19-beide'));g.click('text=Eintragen');ruhe(g)
    auf('Potenzen');g.fill('[data-f="von klassen/1a"]','2027-02-01');g.fill('[data-f="bis klassen/1a"]','2027-02-12');g.click('.tht >> nth=0');g.fill('[data-f=thtext]','Natürliche Hochzahlen');g.click('[aria-label="Nach unten"]');g.click('[aria-label="Nach oben"]');g.keyboard.press('Escape') if 0 else None;tippe('Weg damit');g.click('[aria-label="Weg damit entfernen"]');g.click('text=Sichern');g.click('[aria-label=Schliessen]');g.click('text=Dort auch umbenennen');ruhe(g)
    x=[v.decode() for k,v in R['lp/daten'].items() if k.startswith('lektionen/') and 'Natürliche Hochzahlen' in v.decode()];ok('behaelt Kapitel, neuer Name',len(x)==1 and 'mathematik-potenzen' in x[0],x)
    g.click('[aria-label="Eine Woche weiter"]');ok('naechste Woche Vektoren','Vektoren' in g.inner_text('.lek.plan'));g.click('[data-n="0"]')
    h.evaluate("dispatchEvent(new Event('online'))");ruhe(h);h.wait_for_timeout(500);h.click('[aria-label="Eine Woche weiter"]');h.click('[aria-label="Eine Woche weiter"]');h.screenshot(path=B('20-iphone-woche'),full_page=True);h.click('.lek.plan');h.wait_for_timeout(300);h.screenshot(path=B('21-iphone-themen'));breit(h,'iphone themen');h.click('[aria-label=Schliessen]');h.click('.plus');h.click('.arten [data-art=kapitel]');h.click('.kliste button >> nth=0');h.wait_for_timeout(300);h.screenshot(path=B('22-iphone-kapitel'));breit(h,'iphone kapitel');h.click('[aria-label=Schliessen]')
    # Thema von der Lektion nehmen
    g.click('[aria-label="Eine Woche weiter"]');g.click('.ganz[aria-label*="Hochzahlen"]');g.click('text=Bearbeiten');g.click('.fest button >> nth=1');g.click('.kk >> text=Sichern');ok('Stunde wieder frei',g.locator('.lek.plan').count()==1);g.click('text=Rückgängig');ok('Thema zurueck',g.locator('.lek.plan').count()==0);g.click('[data-n="0"]')
    g.click('.lek .ganz >> nth=0');g.click('text=Bearbeiten');g.click('.fest button >> nth=1');g.click('.kk >> text=Sichern');ok('fragt bei Material','Material gehen' in g.inner_text('.kk'));g.click('text=Abbrechen');g.click('[aria-label=Schliessen]')
    # Reiter
    reit=lambda x,v: x.click(f'.leiste [data-v={v}]')
    reit(g,'phase');ok('ohne Phasen','Trage zuerst' in g.inner_text('#haupt'))
    for t,v,b_ in(('Phase 3','2026-11-23','2027-01-15'),('Phase 4','2027-01-25','2027-03-19')):
        g.click('text=Phase eintragen') if g.locator('text=Phase eintragen').count() else (g.click('[aria-label=Einstellungen]'),g.click('text=Neue Phase'));g.fill('#f-titel',t);g.fill('[data-f=von]',v);g.fill('[data-f=bis]',b_);g.click('.kk >> text=Sichern')
        if g.locator('.kk').count(): g.screenshot(path=B('24-einst'));breit(g,'einst');g.click('[aria-label=Schliessen]')
    ruhe(g);ok('Phasendatei','von: 2027-01-25' in R['lp/daten']['phasen/2026-phase-4.md'].decode());ok('Phase 3',g.inner_text('.mitte')=='Phase 3' and g.locator('.mini').count()>=2 and g.locator('.wk').count()==8,g.inner_text('#haupt'));breit(g,'phase');g.screenshot(path=B('25-phase'));g.click('[aria-label="Eine Phase weiter"]');ok('Phase 4',g.inner_text('.mitte')=='Phase 4' and g.locator('.mini.plan').count()==8,g.locator('.mini').count());g.screenshot(path=B('26-phase4'))
    reit(g,'semester');ok('Semester',g.inner_text('.mitte')=='2026/27' and g.locator('.sz.voll').count()==2,g.inner_text('#haupt'));g.screenshot(path=B('27-semester'));breit(g,'semester');g.click('.sz >> nth=0');g.click('.kk .chip:text-is("Potenzen")');ok('zugeteilt',g.locator('.kliste>div').count()==2);g.screenshot(path=B('28-zuteilen'));breit(g,'zuteilen');ruhe(g);ok('Zeitraum gleich Phase',any('zeit-1a: 2026-11-23 bis 2027-01-15' in x for x in kap()));g.click('[aria-label="Potenzen aus dieser Phase nehmen"]');ok('herausgenommen',g.locator('.kliste>div').count()==1);g.click('.kk >> text=Fertig')
    g.click('.wk >> nth=0');ok('Kopf oeffnet Phase',g.inner_text('.mitte')=='Phase 3');g.click('.wk >> nth=0');ok('Woche aus Phase',g.locator('.woche').count()==1);g.click('[data-n="0"]')
    reit(g,'tag');ok('Tag',g.inner_text('.mitte')=='Montag, 4. Januar' and g.locator('.tz.bereit').count()==1,g.inner_text('.mitte'));g.screenshot(path=B('29-tag'));breit(g,'tag');g.click('.tage button >> nth=3');ok('Todos des Tages',g.locator('.todo').count()==2);g.click('[aria-label="Einen Tag weiter"]');g.click('[aria-label="Einen Tag weiter"]');ok('Wochenende uebersprungen',g.inner_text('.mitte')=='Montag, 11. Januar',g.inner_text('.mitte'))
    reit(g,'unterricht');g.wait_for_selector('.tafel canvas');warte(g,"document.querySelector('.tafel canvas').width>100");ok('Unterricht',g.inner_text('#ring b')=='1A' and 'min' in g.inner_text('#ring') or 'beginnt' in g.inner_text('#ring'),g.inner_text('#ring'));g.wait_for_timeout(300);g.screenshot(path=B('30-unterricht'));breit(g,'unterricht');c0=g.evaluate("(window.__c=document.querySelector('.tafel canvas'),1)");g.evaluate("dispatchEvent(new Event('online'))");ruhe(g);ok('Blatt bleibt stehen',g.evaluate("window.__c.isConnected"));g.click('.ub button >> nth=1');g.wait_for_selector('.ub button:nth-child(2)[aria-pressed=true]');g.click('[aria-label="Eine Lektion weiter"]');ok('naechste Lektion','Bei dieser Lektion' in g.inner_text('.tafel'),g.inner_text('#haupt'));g.click('[data-n="0"]')
    h.evaluate("dispatchEvent(new Event('online'))");ruhe(h);h.wait_for_timeout(500)
    for v in('tag','phase','semester','unterricht'): reit(h,v);h.wait_for_timeout(500);h.screenshot(path=B('31-iphone-'+v));breit(h,'iphone '+v)
    for w,hh in((820,1180),(1440,900)):
        g.set_viewport_size({'width':w,'height':hh})
        for v in('tag','phase','semester','unterricht'): reit(g,v);g.wait_for_timeout(300);breit(g,f'{w} {v}');g.screenshot(path=B(f'32-{w}-{v}'))
    g.set_viewport_size({'width':1180,'height':820});reit(g,'woche')
    # waehrend der Lektion direkt zu den Unterlagen
    q=geraet();q.add_init_script("const M0=Date;window.Date=class extends M0{constructor(...a){a.length?super(...a):super(M0.now()+4500e3)}static now(){return M0.now()+4500e3}};");anm(q);q.wait_for_selector('.leiste');q.wait_for_timeout(1500);q.reload();q.wait_for_selector('#ring');ok('springt zum Unterricht','noch' in q.inner_text('#ring'),q.inner_text('#ring'));q.screenshot(path=B('33-laufend'));q.close()
    # Eingabe waehrend Abgleich
    # offline neu starten
    g.evaluate('navigator.serviceWorker.ready');g.wait_for_timeout(800);MODUS['netz']=False;srv.shutdown();srv.server_close();g.context.set_offline(True);g.reload();g.wait_for_selector('.lek.bereit');ok('offline Start',True);g.click('.ganz');g.locator('.datei').nth(1).click();warte(g,"document.querySelector('canvas')?.width>100");ok('Blatt offline',True)
    g.keyboard.press('Escape');g.keyboard.press('Escape');g.click('.plus');g.click('.kk .chip:has-text("1A")');g.fill('#f-titel','Offline');g.click('.kk .chip:text-is("Mi")');g.click('text=Eintragen');g.wait_for_timeout(1500);g.reload();g.wait_for_selector('.lek.bereit');ok('offline erfasst bleibt',g.locator('.lek:has-text("Offline")').count()==1);g.screenshot(path=B('14-offline'))
    for w,hh in((820,1180),(1440,900),(1180,740)): g.set_viewport_size({'width':w,'height':hh});g.wait_for_timeout(150);breit(g,str(w));g.screenshot(path=B(f'15-{w}'))
    ok('keine Fehler',not g.err and not h.err,(g.err+h.err)[:4])
print(n-len(F),'von',n,'gut')
