(() => {
  const CATS = [
    ['Food', '#ef9c56'], ['Spontane', '#e5504a'], ['Go', '#73d87f'],
    ['Pet', '#ed89ef'], ['Travel', '#6acee5'], ['Home', '#a080fa']
  ];
  const SPEEDS = [['Hızlı (1 dk)', 60], ['Çok hızlı (20 sn)', 20], ['Gerçek zaman', 0]];
  const STARTS = [['3 sa / 4 sa', 0.75], ['1 sa / 4 sa', 0.25], ['20 dk / 4 sa', 1 / 12]];
  const TOTAL_MIN = 240;
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
  let speedIdx = 0, startIdx = 0, startFrac = 0.75, frac = 0.75, doneAt = 0;
  let col = hex(CATS[0][1]), colTarget = col.slice();

  // ---------- demo panel ----------
  const panel = document.getElementById('panel');
  document.getElementById('demoChip').onclick = () => panel.classList.toggle('open');
  function opts(el, list, get, set, dot) {
    el.innerHTML = '';
    list.forEach((o, i) => {
      const b = document.createElement('div'); b.className = 'opt' + (get() === i ? ' on' : '');
      if (dot) { const d = document.createElement('span'); d.className = 'dot'; d.style.background = o[1]; b.appendChild(d); }
      b.appendChild(document.createTextNode(o[0]));
      b.onclick = () => { set(i); opts(el, list, get, set, dot); };
      el.appendChild(b);
    });
  }
  let catIdx = 0;
  opts(document.getElementById('cats'), CATS, () => catIdx, i => {
    catIdx = i; colTarget = hex(CATS[i][1]);
    document.documentElement.style.setProperty('--cat', CATS[i][1]);
    document.getElementById('tag').textContent = CATS[i][0]; splash(0.5);
  }, true);
  opts(document.getElementById('speeds'), SPEEDS, () => speedIdx, i => { speedIdx = i; });
  opts(document.getElementById('starts'), STARTS, () => startIdx, i => { startIdx = i; startFrac = STARTS[i][1]; frac = startFrac; doneAt = 0; splash(0.8); });

  // ---------- labels (notlardaki kural) ----------
  const fmt = m => m <= 0 ? null : m < 1 ? '1 dk' : m < 60 ? Math.max(1, Math.floor(m)) + ' dk' : Math.floor(m / 60) + ' sa';
  const lblTime = document.getElementById('lblTime'), lblTop = document.getElementById('lblTop'), ago = document.getElementById('ago');
  let lastLabel = '';
  function updateLabels() {
    const rem = frac * TOTAL_MIN, f = fmt(rem);
    const s = f || 'Doldu';
    if (s !== lastLabel) { lastLabel = s; lblTime.textContent = s; lblTop.textContent = f ? 'Bitmesine' : 'Süre'; }
    const passed = TOTAL_MIN - rem;
    ago.textContent = passed < 1 ? 'Şimdi' : passed < 60 ? Math.floor(passed) + ' dk önce' : Math.floor(passed / 60) + ' sa önce';
  }

  // ---------- su fiziği ----------
  // Suyun yüzeyi, "etkin yerçekimine" diktir. Etkin yerçekimi = sağa doğru sabit çekim (ilerleme çubuğu mantığı)
  // + telefonun eğimi (ilk duruşa göre fark) + telefonun hareketinden gelen atalet.
  const NW = 32;                                  // yüzeydeki dalga noktası sayısı
  const wy = new Float32Array(NW), wv = new Float32Array(NW);
  let ang = 0, angV = 0;                          // yüzeyin açısı (rad) ve açısal hız
  let tiltX = 0, tiltY = 0, baseX = null, baseY = null;   // cihaz eğimi (ekran düzleminde yerçekimi)
  let inX = 0, inY = 0;                           // atalet (cihaz ivmesi)
  let dragX = 0, dragY = 0, dragging = false, dragStart = null;

  function splash(k) {
    for (let i = 0; i < NW; i++) wv[i] += (Math.random() - 0.5) * k * 2.2;
    angV += (Math.random() - 0.5) * k * 2;
  }
  function ripple(i, k) { for (let j = -2; j <= 2; j++) { const n = i + j; if (n >= 0 && n < NW) wv[n] += k * (1 - Math.abs(j) / 3); } }

  // dokununca: butonun dokunulan yerinde dalga
  const katil = document.getElementById('katil');
  const toast = document.getElementById('toast');
  let toastT = 0;
  function showToast(t, ms) { toast.textContent = t; toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), ms || 1800); }
  katil.addEventListener('pointerdown', e => {
    const r = katil.getBoundingClientRect();
    const v = (e.clientY - r.top) / r.height;            // dikeyde nereye dokunuldu
    ripple(Math.round(v * (NW - 1)), 2.6); angV += (Math.random() - .5) * 3;
    if (navigator.vibrate) navigator.vibrate(10);
    showToast('Katılma isteği gönderilir (prototipte sadece su tepki verir)');
  });

  // sensör yoksa: ekranda sürükleyerek eğme
  const phone = document.getElementById('phone');
  phone.addEventListener('pointerdown', e => { if (e.target.closest('#katil,#panel,#demoChip')) return; dragging = true; dragStart = [e.clientX, e.clientY]; });
  addEventListener('pointermove', e => { if (!dragging) return; dragX = (e.clientX - dragStart[0]) / 120; dragY = (e.clientY - dragStart[1]) / 120; });
  addEventListener('pointerup', () => { dragging = false; dragX = 0; dragY = 0; });

  // cihaz eğimi ve hareketi
  let sensorOn = false;
  const info = document.getElementById('motionInfo'), mBtn = document.getElementById('motionBtn');
  function onOrient(e) {
    if (e.beta == null) return;
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    // ekran düzleminde yerçekimi (x sağa, y aşağı)
    const gx = Math.cos(b) * Math.sin(g), gy = Math.sin(b);
    if (baseX === null) { baseX = gx; baseY = gy; }
    tiltX = gx - baseX; tiltY = gy - baseY;
    sensorOn = true;
  }
  function onMotion(e) {
    const a = e.acceleration; if (!a || a.x == null) return;
    // telefon bir yöne ivmelenince su ters yöne itilir
    inX += (-(a.x || 0) * 0.05 - inX) * 0.5;
    inY += (((a.y || 0)) * 0.05 - inY) * 0.5;
  }
  function startSensors() {
    const go = () => { addEventListener('deviceorientation', onOrient); addEventListener('devicemotion', onMotion); baseX = null;
      mBtn.textContent = 'Hareket açık · duruşu sıfırla'; mBtn.classList.add('on');
      setTimeout(() => { if (!sensorOn) info.textContent = 'Bu tarayıcı hareket bilgisini vermiyor (Claude içindeki önizleme vermez). GitHub Pages bağlantısından aç ya da ekranda parmağını sürükle.'; }, 1500); };
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().then(r => {
          if (r === 'granted') { if (DeviceMotionEvent.requestPermission) DeviceMotionEvent.requestPermission().catch(() => {}); go(); }
          else info.textContent = 'İzin verilmedi. Safari bu kararı hatırlıyor: sekmeyi kapatıp sayfayı yeniden aç ve çıkan pencerede İzin Ver de. Yine çıkmazsa Ayarlar > Safari > Gelişmiş > Web Sitesi Verileri\'nden bu sitenin verisini sil.';
        }).catch(() => { info.textContent = 'İzin istenemedi (Claude içindeki önizleme hareket bilgisini vermez). GitHub Pages bağlantısından aç ya da ekranda sürükle.'; });
      } else go();
    } catch (e) { info.textContent = 'Hareket bilgisi alınamadı; ekranda sürükleyerek dene.'; }
  }
  const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  mBtn.onclick = () => {
    if (sensorOn) { baseX = null; splash(.4); return; }
    if (inFrame) { info.textContent = 'Claude içindeki önizleme hareket sensörüne izin vermiyor. Telefon hareketini görmek için GitHub Pages bağlantısından Safari ya da Chrome ile aç. Burada ekranda parmağını sürükleyerek deneyebilirsin.'; return; }
    startSensors();
  };
  // Android'de izin gerekmez: hemen başla
  if (!inFrame && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function') startSensors();

  // ---------- WebGL ----------
  const cv = document.getElementById('liq');
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
precision highp float;
uniform vec2 uSize; uniform float uDpr, uT, uS0, uSpan; uniform vec2 uN; uniform vec3 uCol;
uniform float uW[${NW}];
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
vec2 C; float R, HX;
float sdCap(vec2 p){vec2 q=abs(p-C)-vec2(HX,0.);return length(max(q,0.))+min(max(q.x,q.y),0.)-R;}
float wave(float u){
  float x=clamp((u/uSpan*.5+.5)*${NW - 1}.,0.,${NW - 1}.);
  float w=0.;
  for(int i=0;i<${NW};i++){ float fi=float(i); w+=uW[i]*max(0.,1.-abs(x-fi)); }
  return w;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;
  float W=uSize.x,H=uSize.y,ins=2.;
  C=vec2(W*.5,H*.5); R=H*.5-ins; HX=W*.5-ins-R;
  vec2 n=uN, tg=vec2(-n.y,n.x);
  vec2 q=p-C;
  float s=dot(q,n), u=dot(q,tg);
  float surf=uS0+wave(u)+sin(u*.22+uT*3.1)*.55+sin(u*.41-uT*2.3)*.35;
  float dc=sdCap(p);
  float ds=surf-s;                       // <0: suyun içi
  float d=max(dc,ds);
  float a=smoothstep(.7,-.7,d);
  if(a<=0.001){ gl_FragColor=vec4(0.); return; }
  vec3 base=uCol;
  float depth=clamp((s-surf)/(R*2.),0.,1.);     // yüzeyden ne kadar derin
  float yn=q.y/R;
  // su: açık, hafif saydam; derine indikçe renk koyulaşır
  vec3 c=mix(mix(base,vec3(1.),.28),base*.82,smoothstep(0.,1.,depth));
  // tüp hacmi: üst ve alt kenarlar hafif koyu
  float edge=smoothstep(.55,1.,abs(yn));
  c=mix(c,base*.62,edge*.4);
  // içte kayan ışık desenleri (kostik)
  vec2 cq=vec2(p.x*.035+uT*.4,p.y*.06-uT*.25);
  float cs=noise(cq+vec2(noise(cq*.7+uT*.2)));
  c+=vec3(.07)*smoothstep(.55,.85,cs)*(1.-depth*.6);
  // yüzey çizgisi: ince parlak menisküs + altında açık bant
  float ls=abs(ds);
  c=mix(c,vec3(1.),smoothstep(1.8,.3,ls)*.75);
  c=mix(c,mix(base,vec3(1.),.5),smoothstep(7.,0.,-ds)*.25);
  // cam tüpün üst parlak şeridi
  float stripe=smoothstep(-.95,-.66,yn)*smoothstep(-.2,-.48,yn);
  c=mix(c,vec3(1.),stripe*.3);
  // yükselen küçük kabarcıklar (yerçekiminin tersine)
  for(int i=0;i<4;i++){
    float fi=float(i);
    float tt=fract(uT*(.18+fi*.05)+hash(vec2(fi,2.)));
    float lane=(hash(vec2(fi,5.))-.5)*R*1.6;
    vec2 bp=C+tg*lane-n*(mix(R*1.2,-R*1.4,tt))+vec2(hash(vec2(fi,9.))*W*.6-W*.3,0.);
    float br=.8+fi*.3;
    float m=smoothstep(.6,-.6,length(p-bp)-br)*step(0.,-ds-1.5);
    c=mix(c,vec3(1.),m*.5);
  }
  float alpha=a*mix(.72,.92,smoothstep(0.,.6,depth));
  gl_FragColor=vec4(c*alpha,alpha);
}`;
  let fallback = !gl, uni = {};
  function mk(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  if (gl) {
    try {
      const prog = gl.createProgram();
      gl.attachShader(prog, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ['uSize', 'uDpr', 'uT', 'uS0', 'uSpan', 'uN', 'uCol', 'uW'].forEach(n => uni[n] = gl.getUniformLocation(prog, n));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } catch (e) { console.error(e); fallback = true; }
  }
  if (fallback) cv.style.display = 'none';
  let cssW = 0, cssH = 0, dpr = 1;
  function resize() { const r = cv.getBoundingClientRect(); cssW = r.width; cssH = r.height; dpr = Math.min(devicePixelRatio || 1, 3); cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr); if (gl) gl.viewport(0, 0, cv.width, cv.height); }
  new ResizeObserver(resize).observe(cv); resize();

  // ---------- döngü ----------
  const t0 = performance.now(); let lastT = t0, prevFrac = frac;
  showToast('Telefonu eğ ya da ekranda parmağını sürükle', 2600);
  function frame(now) {
    const dt = Math.min(0.033, (now - lastT) / 1000); lastT = now;
    const sp = SPEEDS[speedIdx][1];
    if (doneAt) { if (now - doneAt > 1800) { frac = startFrac; doneAt = 0; splash(1.2); } }
    else { frac = Math.max(0, frac - (sp ? startFrac / sp : 1 / (TOTAL_MIN * 60)) * dt); if (frac <= 0) doneAt = now; }

    // etkin yerçekimi → hedef açı
    const gx = 1 + (tiltX + dragX) * 0.9 + inX, gy = (tiltY + dragY) * 1.1 + inY;
    const target = Math.max(-1.25, Math.min(1.25, Math.atan2(gy, gx)));
    // su: az sönümlü yay (çalkalanır, birkaç kez gidip gelir)
    const steps = 3, h = dt / steps;
    for (let k = 0; k < steps; k++) {
      const angA = (target - ang) * 70 - angV * 2.4;
      angV += angA * h; ang += angV * h;
      // açısal ivme yüzeyde dalga oluşturur (çalkalanma)
      for (let i = 0; i < NW; i++) {
        const uu = i / (NW - 1) * 2 - 1;
        const l = i > 0 ? wy[i - 1] : wy[1], r = i < NW - 1 ? wy[i + 1] : wy[NW - 2];
        let acc = (l + r - 2 * wy[i]) * 2600 - wv[i] * 1.6 - wy[i] * 6;
        acc += -angA * uu * 1.1;
        wv[i] += acc * h;
      }
      for (let i = 0; i < NW; i++) { wy[i] += wv[i] * h; wy[i] = Math.max(-9, Math.min(9, wy[i])); }
    }
    // su azalırken yüzeyde küçük kıpırtı
    if (prevFrac - frac > 0) { if (Math.random() < 0.08) ripple((Math.random() * NW) | 0, (Math.random() - .5) * 0.8); }
    prevFrac = frac;
    for (let i = 0; i < 3; i++) col[i] += (colTarget[i] - col[i]) * Math.min(1, dt * 6);
    updateLabels();

    if (!fallback) {
      const nX = Math.cos(ang), nY = Math.sin(ang);
      const ins = 2, R = cssH / 2 - ins, HX = cssW / 2 - ins - R;
      const ext = HX * Math.abs(nX) + R;            // tüpün bu yöndeki yarı uzunluğu
      const S0 = ext - frac * 2 * ext;              // yüzeyin yeri (dolu kısım = frac)
      const span = R / Math.max(0.25, Math.abs(nX)) ;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uni.uSize, cssW, cssH); gl.uniform1f(uni.uDpr, dpr); gl.uniform1f(uni.uT, (now - t0) / 1000);
      gl.uniform1f(uni.uS0, S0); gl.uniform1f(uni.uSpan, span); gl.uniform2f(uni.uN, nX, nY);
      gl.uniform3f(uni.uCol, col[0], col[1], col[2]); gl.uniform1fv(uni.uW, wy);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else {
      const c3 = col.map(v => Math.round(v * 255)).join(',');
      katil.style.background = `linear-gradient(90deg, rgba(255,255,255,.16) ${(1 - frac) * 100}%, rgb(${c3}) ${(1 - frac) * 100}%)`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
