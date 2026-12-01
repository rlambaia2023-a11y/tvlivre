/* Tela Livre — controles de reprodução (módulo extra)
   ------------------------------------------------------------------
   Este arquivo NÃO faz parte da página principal (index.html). O servidor
   o coloca na página na hora de entregar, logo depois do hls.js e antes do
   código da TV. Ele só conversa com a página pelo elemento <video id="video">,
   pelo hls.js e pelo teclado/controle remoto.

   O que ele faz:
   1. Pausar, voltar e avançar em tudo que passa no player: canais ao vivo,
      rádios, TV de outros países e "Meus vídeos". (Filmes e séries do Pluto
      já têm esses comandos na página; aqui eles ganham a barra e o resto.)
   2. Durante a pausa, o vídeo continua carregando à frente: o limite de folga
      do hls.js sobe enquanto está pausado e volta ao normal no play.
   3. No ao vivo, pausar vira "assistir atrasado": ao soltar a pausa o canal
      continua de onde parou, e o botão "Ao vivo" volta para o momento atual.

   Controle remoto, com o player aberto:
   - OK, ⏯, ▶ ou ⏸ ............ pausa / continua
   - ⏪ / ⏩ ...................... volta / avança 10 s
   - ← / → .................... em "Meus vídeos": volta 10 s / avança 30 s;
                                no ao vivo, só enquanto pausado (sem pausa,
                                continuam abrindo a lista e as opções)
   Os filmes e séries do Pluto seguem com os comandos da própria página.

   No fim deste arquivo fica também o módulo "Girar tela" (girar a TV em
   qualquer ângulo, botão ⟳ e Ajustes › Girar tela). */
(function () {
  "use strict";

  /* ---------- 1) hls.js: guarda a instância e dá mais folga para trás ---------- */
  var H = window.Hls, atual = null;
  if (H && !H.__tlControles) {
    var TL = function (cfg) {
      cfg = cfg || {};
      // Guarda até 90 s já assistidos, para dar para voltar sem baixar de novo.
      cfg.backBufferLength = Math.max(cfg.backBufferLength || 0, 90);
      var inst;
      if (typeof Reflect !== "undefined" && Reflect.construct) inst = Reflect.construct(H, [cfg], TL);
      else { inst = this; H.call(inst, cfg); }
      atual = inst;
      return inst;
    };
    TL.prototype = Object.create(H.prototype, { constructor: { value: TL, writable: true, configurable: true } });
    try { Object.setPrototypeOf(TL, H); } catch (e) { for (var k in H) TL[k] = H[k]; }
    TL.__tlControles = true;
    window.Hls = TL;
  }
  function hlsAtivo(v) { return atual && atual.media === v ? atual : null; }

  // Para diagnóstico no console do navegador: window.TLControles.hls() devolve o hls.js em uso.
  window.TLControles = { hls: function () { return atual; } };

  /* ---------- 2) espera a página montar o player ---------- */
  function iniciar() {
    var video = document.getElementById("video"), player = document.getElementById("player");
    if (!video || !player) return;
    video.preload = "auto";

    /* ---------- barra de controles ---------- */
    var css = document.createElement("style");
    css.textContent =
      ".tlc{position:absolute;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:4;width:min(860px,94vw);" +
      "background:rgba(11,15,20,.88);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:14px 18px;display:flex;flex-direction:column;gap:10px;" +
      "font-family:var(--font-body,system-ui);color:#e9edf2;transition:opacity .25s}" +
      ".tlc.off{opacity:0;pointer-events:none}" +
      ".tlc .lin{display:flex;align-items:center;gap:12px;min-width:0}" +
      ".tlc button{background:rgba(255,255,255,.08);border:2px solid transparent;color:inherit;border-radius:999px;min-width:3.1em;height:3.1em;padding:0 .9em;font:inherit;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:.35em;white-space:nowrap}" +
      ".tlc button:hover,.tlc button:focus{border-color:var(--signal,#ffb547);outline:none}" +
      ".tlc .pp{background:var(--signal,#ffb547);color:#111;min-width:3.6em;height:3.6em;font-size:1.05em}" +
      ".tlc .aovivo{margin-left:auto;font-size:.8em;letter-spacing:.06em}" +
      ".tlc .aovivo.on{background:var(--live,#ff4d4d);color:#fff}" +
      ".tlc .tempo{font-variant-numeric:tabular-nums;color:#c9d1dc;font-size:.95em;white-space:nowrap}" +
      ".tlc .msg{color:#97a3b4;font-size:.85em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}" +
      ".tlc .trilha{position:relative;flex:1;height:8px;border-radius:4px;background:rgba(255,255,255,.14);overflow:hidden;cursor:pointer}" +
      ".tlc .trilha i{position:absolute;top:0;bottom:0;left:0;border-radius:4px}" +
      ".tlc .trilha .car{background:rgba(255,255,255,.32)}" +
      ".tlc .trilha .vis{background:var(--signal,#ffb547)}" +
      ".tlc-salto{position:absolute;top:50%;z-index:4;transform:translateY(-50%);font-family:var(--font-display,system-ui);font-weight:800;font-size:clamp(28px,3vw,56px);" +
      "color:#fff;background:rgba(0,0,0,.55);padding:.2em .6em;border-radius:14px;pointer-events:none;transition:opacity .3s}" +
      ".tlc-salto.esq{left:8%}.tlc-salto.dir{right:8%}.tlc-salto.off{opacity:0}" +
      ".tlc-pausa{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:3;width:110px;height:110px;border-radius:50%;background:rgba(0,0,0,.5);" +
      "display:grid;place-items:center;pointer-events:none}" +
      ".tlc-pausa:before,.tlc-pausa:after{content:'';position:absolute;top:32px;width:14px;height:46px;border-radius:4px;background:#fff}" +
      ".tlc-pausa:before{left:36px}.tlc-pausa:after{right:36px}" +
      ".player.cam .tlc,.player.cam .tlc-pausa,.player.cam .tlc-salto{display:none!important}" +
      "@media (prefers-reduced-motion:reduce){.tlc,.tlc-salto{transition:none}}";
    document.head.appendChild(css);

    var bar = document.createElement("div");
    bar.className = "tlc off";
    bar.innerHTML =
      '<div class="lin"><button class="vol" aria-label="Voltar 10 segundos">⏪ 10</button>' +
      '<button class="pp" aria-label="Pausar">❚❚</button>' +
      '<button class="ava" aria-label="Avançar 10 segundos">10 ⏩</button>' +
      '<span class="tempo"></span><button class="aovivo" hidden>AO VIVO</button></div>' +
      '<div class="lin"><div class="trilha"><i class="car"></i><i class="vis"></i></div></div>' +
      '<div class="lin"><span class="msg"></span></div>';
    player.appendChild(bar);
    var salto = document.createElement("div"); salto.className = "tlc-salto off"; player.appendChild(salto);
    var icone = document.createElement("div"); icone.className = "tlc-pausa"; icone.hidden = true; player.appendChild(icone);
    function $(s) { return bar.querySelector(s); }

    /* ---------- estado do vídeo ---------- */
    function temVideo() { return !player.hidden && !player.classList.contains("cam") && !!(video.currentSrc || video.getAttribute("src") || hlsAtivo(video)); }
    function sobDemanda() {
      // O hls.js sabe se a playlist é ao vivo; sem ele, ao vivo aparece com duração infinita.
      var h = hlsAtivo(video);
      if (h && h.levels && h.levels.length) {
        var lv = h.levels[h.currentLevel >= 0 ? h.currentLevel : 0] || h.levels[0];
        if (lv && lv.details) return !lv.details.live;
      }
      return isFinite(video.duration) && video.duration > 0;
    }
    function ehFilmePluto() { var h = document.getElementById("o-hint"); return !!(h && /volta 10/.test(h.textContent)); }
    function janela() {
      // Até onde dá para ir: no ao vivo, a janela que a emissora deixa disponível.
      var s = video.seekable, ini = 0, fim = 0;
      if (s && s.length) { ini = s.start(0); fim = s.end(s.length - 1); }
      else if (video.buffered.length) { ini = video.buffered.start(0); fim = video.buffered.end(video.buffered.length - 1); }
      if (sobDemanda()) { ini = 0; fim = video.duration; }
      var h = hlsAtivo(video);
      if (!sobDemanda() && h && h.liveSyncPosition) fim = Math.max(ini, Math.min(fim || h.liveSyncPosition, h.liveSyncPosition));
      return { ini: ini, fim: fim };
    }
    function aFrente() {
      var b = video.buffered, t = video.currentTime;
      for (var i = 0; i < b.length; i++) if (b.start(i) <= t + 0.5 && b.end(i) >= t) return Math.max(0, b.end(i) - t);
      return 0;
    }
    function atraso() { if (sobDemanda()) return 0; var j = janela(); return Math.max(0, j.fim - video.currentTime); }
    function relogio(s) {
      s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
      return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0");
    }

    /* ---------- folga extra durante a pausa ---------- */
    var original = null, dono = null;
    function folgaPausa(liga) {
      var h = hlsAtivo(video); if (!h) return;
      var c = h.config;
      if (dono !== h) { dono = h; original = { mbl: c.maxBufferLength, mmbl: c.maxMaxBufferLength, mbs: c.maxBufferSize, lat: c.liveMaxLatencyDurationCount }; }
      if (liga) {
        // Pausado: deixa o hls.js continuar baixando por até 10 min (ou ~120 MB) à frente.
        c.maxBufferLength = Math.max(original.mbl, 600);
        c.maxMaxBufferLength = Math.max(original.mmbl, 600);
        c.maxBufferSize = Math.max(original.mbs || 0, 120 * 1000 * 1000);
        if (!sobDemanda()) atrasado(true);
        try { h.startLoad(-1); } catch (e) {}
      } else {
        // Play: volta ao limite normal (o que já foi baixado continua guardado).
        c.maxBufferLength = original.mbl; c.maxMaxBufferLength = original.mmbl; c.maxBufferSize = original.mbs;
      }
    }
    function atrasado(sim) {
      // No ao vivo, o hls.js costuma pular de volta para o momento atual quando fica muito atrás.
      // Enquanto a pessoa assiste atrasado de propósito, esse pulo fica desligado.
      var h = hlsAtivo(video); if (!h) return;
      if (dono !== h) folgaPausa(false);
      h.config.liveMaxLatencyDurationCount = sim ? 1e6 : (original && original.lat) || 12;
      if (h.config.liveMaxLatencyDuration !== undefined && sim) h.config.liveMaxLatencyDuration = 1e6;
    }

    /* ---------- comandos ---------- */
    function tocarPausar(forca) {
      if (!temVideo()) return;
      var pausar = forca === "pausa" || (forca !== "play" && !video.paused);
      if (pausar) video.pause(); else { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      mostrar();
    }
    var acumulo = 0, acumuloT = 0;
    function pular(seg) {
      if (!temVideo()) return;
      // Apertos seguidos aceleram: 10 s, 10 s, 20 s, 30 s…
      var agora = Date.now();
      acumulo = agora - acumuloT < 900 ? acumulo + 1 : 0; acumuloT = agora;
      var passo = seg * (acumulo < 2 ? 1 : Math.min(acumulo, 6) - 0);
      var j = janela(), alvo = video.currentTime + passo;
      if (!sobDemanda()) { atrasado(true); alvo = Math.min(alvo, j.fim - 1); }
      alvo = Math.max(j.ini + 0.1, Math.min(alvo, (sobDemanda() ? j.fim - 1 : j.fim)));
      video.currentTime = alvo;
      salto.textContent = (passo < 0 ? "⏪ " : "⏩ ") + Math.abs(passo) + " s";
      salto.className = "tlc-salto " + (passo < 0 ? "esq" : "dir");
      clearTimeout(salto._t); salto._t = setTimeout(function () { salto.classList.add("off"); }, 700);
      mostrar();
    }
    function irAoVivo() {
      var j = janela(); var h = hlsAtivo(video);
      video.currentTime = h && h.liveSyncPosition ? h.liveSyncPosition : Math.max(j.ini, j.fim - 3);
      atrasado(false);
      if (video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      mostrar();
    }
    $(".vol").onclick = function () { pular(-10); };
    $(".ava").onclick = function () { pular(10); };
    $(".pp").onclick = function () { tocarPausar(); };
    $(".aovivo").onclick = irAoVivo;
    $(".trilha").onclick = function (e) {
      var r = this.getBoundingClientRect(), j = janela(), f = (e.clientX - r.left) / r.width;
      if (j.fim > j.ini) { if (!sobDemanda()) atrasado(true); video.currentTime = j.ini + f * (j.fim - j.ini); mostrar(); }
    };

    /* ---------- barra: mostra, esconde e atualiza ---------- */
    var someT = null;
    function mostrar() {
      if (!temVideo()) return;
      atualizar();
      bar.classList.remove("off");
      var osd = document.getElementById("osd"); if (osd) osd.classList.add("hide");
      clearTimeout(someT);
      someT = setTimeout(function () { if (!video.paused) bar.classList.add("off"); }, 4000);
    }
    function atualizar() {
      if (!temVideo()) { bar.classList.add("off"); icone.hidden = true; return; }
      var j = janela(), vod = sobDemanda(), t = video.currentTime, frente = aFrente();
      var total = Math.max(0.001, j.fim - j.ini);
      $(".vis").style.width = Math.max(0, Math.min(100, (t - j.ini) / total * 100)) + "%";
      $(".car").style.width = Math.max(0, Math.min(100, (t + frente - j.ini) / total * 100)) + "%";
      var pp = $(".pp"); pp.textContent = video.paused ? "▶" : "❚❚"; pp.setAttribute("aria-label", video.paused ? "Continuar" : "Pausar");
      icone.hidden = !video.paused;
      var av = $(".aovivo"), atr = atraso();
      av.hidden = vod;
      av.classList.toggle("on", !vod && atr < 15);
      av.textContent = !vod && atr >= 15 ? "VOLTAR AO VIVO" : "AO VIVO";
      $(".tempo").textContent = vod ? relogio(t) + " / " + relogio(j.fim) : (atr >= 15 ? relogio(atr) + " atrás do ao vivo" : "");
      var msg = "";
      if (video.paused) msg = "Pausado · já carregou " + relogio(frente) + " à frente" + (hlsAtivo(video) ? " e continua carregando" : "");
      else if (frente < 2 && video.readyState < 3) msg = "Carregando…";
      else msg = "Folga guardada: " + relogio(frente) + (ehFilmePluto() ? " · ← volta 10 s · → avança 30 s" : vod ? " · ← volta 10 s · → avança 30 s" : " · OK pausa · ⏪ ⏩ voltam e avançam");
      $(".msg").textContent = msg;
      // Voltou para perto do ao vivo sozinho: religa o pulo automático para não ficar para trás.
      if (!vod && !video.paused && atr < 10 && hlsAtivo(video) && hlsAtivo(video).config.liveMaxLatencyDurationCount > 1e5) atrasado(false);
    }
    setInterval(function () { if (!bar.classList.contains("off") || video.paused) atualizar(); if (player.hidden) { bar.classList.add("off"); icone.hidden = true; } }, 500);

    video.addEventListener("pause", function () { if (!temVideo() || video.ended) return; folgaPausa(true); mostrar(); });
    video.addEventListener("play", function () { folgaPausa(false); mostrar(); });
    video.addEventListener("seeked", atualizar);
    video.addEventListener("loadstart", function () { dono = null; original = null; icone.hidden = true; });

    /* ---------- controle remoto ---------- */
    function painelOuSenha() {
      var ids = ["plist", "popts", "pin"];
      for (var i = 0; i < ids.length; i++) { var el = document.getElementById(ids[i]); if (el && !el.hidden) return true; }
      return false;
    }
    window.addEventListener("keydown", function (e) {
      if (!temVideo() || painelOuSenha()) return;
      var a = document.activeElement; if (a && a.tagName === "INPUT") return;
      var k = e.keyCode, feito = true;
      // Filmes e séries do Pluto: a página já cuida de ←/→/OK; aqui só a barra aparece junto.
      if (ehFilmePluto()) { if ([13, 32, 37, 39, 412, 417, 415, 19, 10252, 179].indexOf(k) > -1) setTimeout(mostrar, 0); return; }
      if (k === 13 || k === 32 || k === 10252 || k === 179) tocarPausar();
      else if (k === 415) tocarPausar("play");
      else if (k === 19) tocarPausar("pausa");
      else if (k === 412) pular(-10);
      else if (k === 417) pular(10);
      else if ((k === 37 || k === 39) && sobDemanda()) pular(k === 37 ? -10 : 30);
      else if ((k === 37 || k === 39) && video.paused) pular(k === 37 ? -10 : 10);
      else feito = false;
      if (feito) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    player.addEventListener("mousemove", function () { if (temVideo()) mostrar(); });

    /* Samsung (Tizen): pede as teclas de mídia do controle. */
    try {
      if (window.tizen && tizen.tvinputdevice) ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaRewind", "MediaFastForward"].forEach(function (n) { try { tizen.tvinputdevice.registerKey(n); } catch (e) {} });
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();

/* Tela Livre — girar a tela (módulo extra)
   ------------------------------------------------------------------
   Fica fora da página principal (index.html): o servidor coloca este arquivo
   na página na hora de entregar. Serve para quem assiste no celular (ou em
   qualquer tela) e quer a imagem em outra posição.

   O que ele faz:
   1. Gira a TV inteira — menus, lista de canais e o player — no ângulo que a
      pessoa quiser, de 0° a 359°, grau por grau. Em 90° e 270° a tela ocupa o
      espaço todo (troca largura por altura); nos ângulos "tortos" ela encolhe
      só o necessário para caber sem cortar nada.
   2. Atalhos: 0°, 90°, 180°, 270°, girar 90° para cada lado e ajuste fino de 1°
      em 1° (com a barra deslizante ou digitando o número).
   3. Quando o navegador deixa (Android/Chrome), também trava o celular deitado
      ou em pé em tela cheia, do jeito nativo do aparelho.
   4. O ângulo escolhido fica salvo neste aparelho e volta sozinho na próxima vez.

   Onde fica:
   - Botão redondo ⟳ no canto da tela (aparece em celular e tablet, ou sempre
     que a tela estiver girada, para dar para desfazer).
   - Ajustes › Girar tela (em qualquer aparelho). */
(function () {
  "use strict";
  if (window.TLGirar) return; // já carregado
  var CHAVE = "telalivre.girar";
  var angulo = 0, travada = "";

  function lerSalvo() {
    try { var d = JSON.parse(localStorage.getItem(CHAVE) || "{}"); angulo = norm(+d.a || 0); } catch (e) { angulo = 0; }
  }
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify({ a: angulo })); } catch (e) {} }
  function norm(a) { a = Math.round(a) % 360; if (a < 0) a += 360; return isFinite(a) ? a : 0; }
  function toque() { try { return matchMedia("(pointer:coarse)").matches || ("ontouchstart" in window && Math.min(screen.width, screen.height) < 900); } catch (e) { return false; } }

  /* ---------- estilo do giro ---------- */
  var giro = document.createElement("style"); giro.id = "tlg-giro";
  function aplicar() {
    var a = angulo;
    if (!a) { giro.textContent = ""; document.documentElement.classList.remove("tlg-on"); atualizarPainel(); return; }
    var W = window.innerWidth, H = window.innerHeight, r = a * Math.PI / 180;
    var c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    // Perto de 90°/270°, a caixa da página troca largura por altura para ocupar a tela toda.
    var w = s > c ? H : W, h = s > c ? W : H;
    var k = Math.min(W / (w * c + h * s), H / (w * s + h * c), 1);
    if (k > 0.995) k = 1;
    giro.textContent =
      "html.tlg-on{overflow:hidden!important;background:#000!important;height:100%!important}" +
      "html.tlg-on body{position:fixed!important;margin:0!important;left:" + ((W - w) / 2) + "px!important;top:" + ((H - h) / 2) + "px!important;" +
      "width:" + w + "px!important;height:" + h + "px!important;min-height:0!important;overflow-x:hidden!important;overflow-y:auto!important;" +
      "-webkit-overflow-scrolling:touch;transform-origin:50% 50%!important;-webkit-transform:rotate(" + a + "deg) scale(" + k + ");transform:rotate(" + a + "deg) scale(" + k + ")!important;" +
      "background-color:#0b0f14}";
    document.documentElement.classList.add("tlg-on");
    atualizarPainel();
  }
  function definir(a) { angulo = norm(a); salvar(); aplicar(); }

  // Com a página girada quem rola é o <body>; a página usa window.scrollTo(0,0) ao trocar de aba.
  var scrollOrig = window.scrollTo;
  window.scrollTo = function (x, y) {
    try { scrollOrig.apply(window, arguments); } catch (e) {}
    if (angulo && document.body) {
      try {
        if (x && typeof x === "object") document.body.scrollTo(x); else { document.body.scrollLeft = +x || 0; document.body.scrollTop = +y || 0; }
      } catch (e) {}
    }
  };

  /* ---------- trava nativa (Android/Chrome em tela cheia) ---------- */
  function podeTravar() { return !!(screen.orientation && screen.orientation.lock); }
  function travar(tipo) {
    var el = document.documentElement;
    var fs = el.requestFullscreen || el.webkitRequestFullscreen;
    var p;
    try { p = fs && !document.fullscreenElement && !document.webkitFullscreenElement ? fs.call(el) : null; } catch (e) { p = null; }
    Promise.resolve(p).then(function () { return screen.orientation.lock(tipo); }).then(function () {
      travada = tipo; aviso(tipo.indexOf("land") === 0 ? "Celular travado deitado." : "Celular travado em pé.");
      atualizarPainel();
    }).catch(function () { aviso("Este aparelho não deixa travar sozinho. Use os graus acima, que funcionam em qualquer celular."); });
  }
  function destravar() {
    try { screen.orientation.unlock(); } catch (e) {}
    try { if (document.fullscreenElement) document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch (e) {}
    travada = ""; aviso("Trava solta: o celular volta a girar sozinho."); atualizarPainel();
  }

  /* ---------- botão flutuante e painel ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".tlg-bt{position:fixed;left:calc(14px + env(safe-area-inset-left,0px));bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:60;width:48px;height:48px;border-radius:50%;" +
    "border:1px solid rgba(255,255,255,.18);background:rgba(11,15,20,.78);color:#e9edf2;font-size:24px;line-height:1;display:grid;place-items:center;cursor:pointer;opacity:.6;" +
    "-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);-webkit-tap-highlight-color:transparent}" +
    ".tlg-bt:hover,.tlg-bt:focus{opacity:1;outline:none;border-color:var(--signal,#ffb547)}" +
    ".tlg-bt[hidden]{display:none}" +
    ".tlg-fundo{position:fixed;inset:0;z-index:61;background:rgba(4,7,11,.55)}" +
    ".tlg-p{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:62;width:min(420px,92%);max-height:92%;overflow:auto;box-sizing:border-box;" +
    "background:linear-gradient(180deg,#121a26,#0c121a);border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:18px;color:#e9edf2;font-family:var(--font-body,system-ui);" +
    "box-shadow:0 30px 80px -20px rgba(0,0,0,.8)}" +
    ".tlg-p[hidden],.tlg-fundo[hidden]{display:none}" +
    ".tlg-p h3{margin:0 0 4px;font-size:1.15em;display:flex;align-items:center;gap:8px}" +
    ".tlg-p .x{margin-left:auto;background:rgba(255,255,255,.08);border:0;color:inherit;width:36px;height:36px;border-radius:50%;font-size:20px;cursor:pointer}" +
    ".tlg-p .grau{font-family:var(--font-display,system-ui);font-weight:800;font-size:2.6em;text-align:center;margin:6px 0 2px;font-variant-numeric:tabular-nums;color:var(--signal,#ffb547)}" +
    ".tlg-p .lin{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0}" +
    ".tlg-p button.b{flex:1 1 0;min-width:64px;min-height:44px;padding:0 10px;border-radius:12px;border:2px solid transparent;background:rgba(255,255,255,.08);color:inherit;font:inherit;font-weight:700;cursor:pointer}" +
    ".tlg-p button.b:hover,.tlg-p button.b:focus{border-color:var(--signal,#ffb547);outline:none}" +
    ".tlg-p button.b.on{background:var(--signal,#ffb547);color:#111}" +
    ".tlg-p input[type=range]{width:100%;accent-color:var(--signal,#ffb547);height:32px}" +
    ".tlg-p .num{display:flex;align-items:center;gap:8px;justify-content:center}" +
    ".tlg-p .num input{width:5.5em;min-height:40px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:#0b0f14;color:inherit;font:inherit;text-align:center}" +
    ".tlg-p small,.tlg-p p{color:#97a3b4;font-size:.85em;margin:6px 0 0;line-height:1.4}" +
    ".tlg-p .msg{min-height:1.2em;color:#9fd8b0;text-align:center}" +
    ".tlg-p .sec{border-top:1px solid rgba(255,255,255,.08);margin-top:12px;padding-top:10px}";

  var bt, fundo, painel;
  function montar() {
    if (document.getElementById("tlg-painel")) return;
    document.head.appendChild(css);
    document.head.appendChild(giro);

    bt = document.createElement("button");
    bt.className = "tlg-bt"; bt.type = "button"; bt.textContent = "⟳";
    bt.setAttribute("aria-label", "Girar a tela"); bt.title = "Girar a tela";
    bt.onclick = abrir;

    fundo = document.createElement("div"); fundo.className = "tlg-fundo"; fundo.hidden = true; fundo.onclick = fechar;
    painel = document.createElement("div"); painel.className = "tlg-p"; painel.id = "tlg-painel"; painel.hidden = true;
    painel.setAttribute("role", "dialog"); painel.setAttribute("aria-label", "Girar a tela");
    painel.innerHTML =
      '<h3>⟳ Girar a tela<button class="x" type="button" aria-label="Fechar">×</button></h3>' +
      '<div class="grau" aria-live="polite">0°</div>' +
      '<div class="lin rap">' +
        '<button class="b" type="button" data-a="0">0°</button><button class="b" type="button" data-a="90">90°</button>' +
        '<button class="b" type="button" data-a="180">180°</button><button class="b" type="button" data-a="270">270°</button></div>' +
      '<div class="lin">' +
        '<button class="b" type="button" data-d="-90">↺ 90°</button><button class="b" type="button" data-d="-1">− 1°</button>' +
        '<button class="b" type="button" data-d="1">+ 1°</button><button class="b" type="button" data-d="90">↻ 90°</button></div>' +
      '<input type="range" min="0" max="359" step="1" aria-label="Ângulo da tela em graus">' +
      '<div class="num"><label for="tlg-num">Graus:</label><input id="tlg-num" type="number" min="0" max="359" step="1" inputmode="numeric"><button class="b" type="button" data-ok style="flex:0 0 auto">OK</button></div>' +
      '<div class="lin"><button class="b" type="button" data-a="0">Voltar ao normal</button></div>' +
      '<div class="sec trava"><small>Travar o celular em tela cheia (quando o aparelho deixa):</small>' +
        '<div class="lin"><button class="b" type="button" data-t="landscape">Deitado</button><button class="b" type="button" data-t="portrait">Em pé</button>' +
        '<button class="b" type="button" data-t="">Soltar</button></div></div>' +
      '<p class="msg"></p>' +
      '<p>O ângulo fica salvo neste aparelho. Dica: se o celular também gira sozinho, a TV acompanha e continua no ângulo escolhido.</p>';

    var b = document.body;
    b.appendChild(bt); b.appendChild(fundo); b.appendChild(painel);

    painel.querySelector(".x").onclick = fechar;
    Array.prototype.forEach.call(painel.querySelectorAll("[data-a]"), function (x) { x.onclick = function () { definir(+x.dataset.a); }; });
    Array.prototype.forEach.call(painel.querySelectorAll("[data-d]"), function (x) { x.onclick = function () { definir(angulo + (+x.dataset.d)); }; });
    var rg = painel.querySelector("input[type=range]");
    rg.oninput = function () { definir(+rg.value); };
    var nu = painel.querySelector("#tlg-num");
    function doNumero() { var v = parseInt(nu.value, 10); if (isFinite(v)) definir(v); }
    painel.querySelector("[data-ok]").onclick = doNumero;
    nu.addEventListener("keydown", function (e) { if (e.keyCode === 13) { e.preventDefault(); doNumero(); } e.stopPropagation(); });
    nu.addEventListener("change", doNumero);
    var tr = painel.querySelector(".trava");
    if (!podeTravar()) tr.hidden = true;
    Array.prototype.forEach.call(painel.querySelectorAll("[data-t]"), function (x) { x.onclick = function () { if (x.dataset.t) travar(x.dataset.t); else destravar(); }; });

    // Voltar/Esc fecha o painel sem deixar a página tratar a tecla.
    window.addEventListener("keydown", function (e) {
      if (painel.hidden) return;
      if (e.keyCode === 27 || e.keyCode === 8 && document.activeElement !== nu || e.keyCode === 10009 || e.keyCode === 461) { e.preventDefault(); e.stopImmediatePropagation(); fechar(); }
    }, true);

    montarAjustes();
    aplicar();
    mostrarBotao();
  }

  /* Caixa em Ajustes, logo depois de "Sistema". */
  function montarAjustes() {
    var cfg = document.querySelector("#tab-settings .settings");
    if (!cfg || document.getElementById("tlg-ajustes")) return;
    var box = document.createElement("div"); box.className = "box"; box.id = "tlg-ajustes";
    box.innerHTML =
      '<h2>Girar tela</h2>' +
      '<p>Gira a TV inteira (menus e vídeo) no ângulo que você quiser, grau por grau. Bom para assistir no celular deitado, de cabeça para baixo ou apoiado de lado. Fica salvo neste aparelho.</p>' +
      '<div class="row"><button class="btn f" type="button" id="tlg-abrir">Escolher ângulo</button>' +
      '<button class="btn ghost f" type="button" id="tlg-zerar">Voltar ao normal</button></div>' +
      '<div class="status" id="tlg-status"></div>';
    var sistema = document.getElementById("sys-name");
    var antes = sistema && sistema.closest ? sistema.closest(".box") : null;
    if (antes && antes.parentNode === cfg) cfg.insertBefore(box, antes.nextSibling); else cfg.appendChild(box);
    document.getElementById("tlg-abrir").onclick = abrir;
    document.getElementById("tlg-zerar").onclick = function () { definir(0); };
  }

  function mostrarBotao() { if (bt) bt.hidden = !(toque() || angulo); }
  function atualizarPainel() {
    mostrarBotao();
    var st = document.getElementById("tlg-status");
    if (st) st.textContent = angulo ? "Tela girada em " + angulo + "°." : "Tela na posição normal.";
    if (!painel) return;
    painel.querySelector(".grau").textContent = angulo + "°";
    painel.querySelector("input[type=range]").value = angulo;
    var nu = painel.querySelector("#tlg-num"); if (document.activeElement !== nu) nu.value = angulo;
    Array.prototype.forEach.call(painel.querySelectorAll(".rap [data-a]"), function (x) { x.classList.toggle("on", +x.dataset.a === angulo); });
    Array.prototype.forEach.call(painel.querySelectorAll("[data-t]"), function (x) { x.classList.toggle("on", !!travada && x.dataset.t === travada); });
  }
  var avisoT = null;
  function aviso(t) {
    if (!painel) return;
    var m = painel.querySelector(".msg"); m.textContent = t;
    clearTimeout(avisoT); avisoT = setTimeout(function () { m.textContent = ""; }, 5000);
  }
  var focoAntes = null;
  function abrir() {
    if (!painel) return;
    focoAntes = document.activeElement;
    fundo.hidden = false; painel.hidden = false; atualizarPainel();
    var f = painel.querySelector(".rap .on") || painel.querySelector(".rap button");
    try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function fechar() {
    if (!painel) return;
    fundo.hidden = true; painel.hidden = true;
    try { if (focoAntes && focoAntes.focus) focoAntes.focus({ preventScroll: true }); } catch (e) {}
  }

  window.TLGirar = { definir: definir, angulo: function () { return angulo; }, abrir: abrir };

  lerSalvo();
  var refazT = null;
  function refazer() { clearTimeout(refazT); refazT = setTimeout(aplicar, 120); }
  window.addEventListener("resize", refazer);
  window.addEventListener("orientationchange", refazer);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar); else montar();
})();
