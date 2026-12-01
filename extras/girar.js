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
