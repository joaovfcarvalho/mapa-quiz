"use strict";
(function () {
  var SVG_NS = "http://www.w3.org/2000/svg";
  var $ = function (id) { return document.getElementById(id); };

  // ------------------------------------------------------------------
  // Mapa: limites, projeção e camadas
  // ------------------------------------------------------------------
  var bounds = { latMin: 90, latMax: -90, lngMin: 180, lngMax: -180 };
  function alargar(lat, lng) {
    if (lat < bounds.latMin) bounds.latMin = lat;
    if (lat > bounds.latMax) bounds.latMax = lat;
    if (lng < bounds.lngMin) bounds.lngMin = lng;
    if (lng > bounds.lngMax) bounds.lngMax = lng;
  }
  BRASIL_UF.forEach(function (anel) {
    anel.forEach(function (p) { alargar(p[1], p[0]); });
  });
  DADOS.municipios.forEach(function (m) { alargar(m.lat, m.lng); });
  bounds.latMin -= 0.4; bounds.latMax += 0.4; bounds.lngMin -= 0.4; bounds.lngMax += 0.4;

  var proj = GEO.criarProjecao(bounds, 1000);
  var svg = $("mapa");
  var vbBase = { x: 0, y: 0, w: proj.w, h: proj.h };
  var vb = { x: vbBase.x, y: vbBase.y, w: vbBase.w, h: vbBase.h };
  // fração visível máxima em que os rótulos das faixas ainda cabem no espaço
  // de cada faixa/célula (calculada em desenharFaixas)
  var zoomMaxRotulos = Infinity;
  function atualizarRotulosFaixas() {
    svg.classList.toggle("sem-rotulos-faixa", vb.w / vbBase.w > zoomMaxRotulos);
  }
  function aplicarViewBox() {
    svg.setAttribute("viewBox", vb.x + " " + vb.y + " " + vb.w + " " + vb.h);
    // fração do mapa visível — o CSS multiplica traços, pontos e letras por
    // esse fator para que fiquem sempre com o mesmo tamanho na tela
    var zoom = vb.w / vbBase.w;
    svg.style.setProperty("--zoom", zoom.toFixed(4));
    svg.classList.toggle("perto", zoom < .3);
    svg.classList.toggle("longe", zoom > .6);
    svg.style.setProperty("--marca", (zoom * ajusteMarca).toFixed(4));
    svg.style.setProperty("--letra", (zoom * ajusteLetra).toFixed(4));
    atualizarRotulosFaixas();
  }
  // Quanto menor o mapa na tela, menores as marcas da partida (pontos e
  // nomes), que no celular sumiriam: aqui elas são ampliadas até um tamanho legível.
  // Quem marca poucos municípios amplia tudo; quem marca muitos amplia menos,
  // para os pontos não virarem um borrão.
  var ajusteMarca = 1, ajusteLetra = 1;
  var POUCAS_MARCAS = { ondestou: 1, clique: 1, caminho: 1, cerco: 1, ponte: 1, maiormenor: 1 };
  var ESCALA_LEGIVEL = 1.15; // px na tela por unidade do mapa
  function ajustarMarcas() {
    var rect = svg.getBoundingClientRect();
    var escala = Math.min(rect.width / vbBase.w, rect.height / vbBase.h);
    var total = escala > 0 ? Math.max(1, ESCALA_LEGIVEL / escala) : 1;
    var parcial = Math.min(total, 1.6);
    // na maratona e no estudo os pontos são milhares, e só o último tem nome
    var milhares = jogoModo === "maratona" || jogoModo === "estudo";
    ajusteMarca = POUCAS_MARCAS[jogoModo] ? Math.max(1.6, total) : milhares ? 1 : parcial;
    ajusteLetra = POUCAS_MARCAS[jogoModo] || milhares ? total : parcial;
    aplicarViewBox();
    escreverGraus();
  }
  // as longitudes escritas na borda de baixo do mapa da tela inicial
  function escreverGraus() {
    var el = $("graus");
    if (document.body.dataset.tela !== "modos" || !el.offsetParent) return;
    var m = medidaMapa(), borda = el.getBoundingClientRect();
    el.innerHTML = "";
    for (var lng = -100; lng <= -10; lng += 10) {
      var x = m.x0 + (proj.x(lng) - vb.x) * m.escala - borda.left;
      if (x + borda.left < 380 || x > borda.width - 30) continue; // o cartão do desafio fica por cima
      var s = document.createElement("span");
      s.textContent = -lng + "° O";
      s.style.left = Math.round(x) + "px";
      el.appendChild(s);
    }
  }
  aplicarViewBox();
  if (window.ResizeObserver) new ResizeObserver(ajustarMarcas).observe(svg);
  else window.addEventListener("resize", ajustarMarcas);

  // O <svg> estica para preencher o painel, mas o conteúdo do viewBox é
  // encaixado com escala uniforme e centralizado (preserveAspectRatio padrão,
  // "xMidYMid meet"), deixando sobras vazias num dos eixos. Toda conversão
  // tela -> mapa precisa descontar essas sobras, senão o ponto desliza em
  // direção ao centro — pior perto das bordas.
  function medidaMapa() {
    var rect = svg.getBoundingClientRect();
    var escala = Math.min(rect.width / vb.w, rect.height / vb.h);
    return {
      escala: escala,
      x0: rect.left + (rect.width - vb.w * escala) / 2,
      y0: rect.top + (rect.height - vb.h * escala) / 2,
    };
  }
  // pixel da tela (clientX/Y) -> coordenadas do viewBox do mapa
  function pontoDoMapa(clientX, clientY) {
    var m = medidaMapa();
    return {
      x: vb.x + (clientX - m.x0) / m.escala,
      y: vb.y + (clientY - m.y0) / m.escala,
    };
  }

  function elSvg(tag, attrs, pai) {
    var e = document.createElementNS(SVG_NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (pai || svg).appendChild(e);
    return e;
  }

  var gMar = elSvg("g", { "class": "mar" }); // coordenadas, nomes do mar e o halo da costa
  var gEstados = elSvg("g", {});
  var gContornos = elSvg("g", { visibility: "hidden" }); // municípios que ainda faltam (botão Formas)
  var gFaixas = elSvg("g", {});
  var gMalha = elSvg("g", { visibility: "hidden" }); // formas dos municípios (botão Formas)
  var gNomesUF = elSvg("g", { "class": "nomes-uf" }); // só na tela inicial
  var gDivisas = elSvg("g", {}); // as divisas dos estados de novo, por cima das formas
  var gCirculos = elSvg("g", {});
  var gCidades = elSvg("g", {});
  var gMarcas = elSvg("g", {});

  // fundo de satélite (NASA Blue Marble, recortado nos mesmos limites do
  // mapa — como a projeção é equiretangular, a imagem esticada no viewBox
  // alinha com os contornos); só é baixado na primeira vez que for ligado
  // botão de camada: aceso = a camada está à vista
  function marcarBotao(id, ligado) {
    $(id).classList.toggle("ativo", ligado);
    $(id).setAttribute("aria-pressed", ligado ? "true" : "false");
  }
  var LS_SATELITE = "mapaquiz.satelite";
  var imgSatelite = null;
  function setSatelite(ligado) {
    if (ligado && !imgSatelite) {
      imgSatelite = elSvg("image", {
        x: 0, y: 0, width: proj.w, height: proj.h,
        preserveAspectRatio: "none",
        href: "data/satelite.jpg",
      });
      svg.insertBefore(imgSatelite, gEstados);
    }
    if (imgSatelite) imgSatelite.setAttribute("visibility", ligado ? "visible" : "hidden");
    svg.classList.toggle("satelite", ligado);
    document.body.classList.toggle("com-satelite", ligado);
    marcarBotao("btn-satelite", ligado);
    try { localStorage.setItem(LS_SATELITE, ligado ? "1" : "0"); } catch (e) {}
  }

  // pontos ainda não descobertos: esmaecidos (padrão) ou ocultos de vez
  var LS_PONTOS = "mapaquiz.pontos";
  function setPontosOcultos(ocultos) {
    svg.classList.toggle("sem-pontos", ocultos);
    marcarBotao("btn-pontos", !ocultos);
    $("btn-pontos").title = ocultos
      ? "Pontos não descobertos estão ocultos — clique para mostrá-los esmaecidos"
      : "Pontos não descobertos aparecem esmaecidos — clique para ocultá-los";
    try { localStorage.setItem(LS_PONTOS, ocultos ? "1" : "0"); } catch (e) {}
  }

  function dAnel(anel) {
    return anel.map(function (p, i) {
      return (i === 0 ? "M" : "L") + proj.x(p[0]).toFixed(1) + " " + proj.y(p[1]).toFixed(1);
    }).join("") + "Z";
  }

  // contorno das UFs, cada uma na sua cor de atlas (js/atlas.js); as maiores
  // primeiro, para o DF ficar por cima de Goiás
  var aneisUF = ATLAS.aneisPorUF(BRASIL_UF, DADOS.municipios);
  aneisUF.forEach(function (a) {
    elSvg("path", { d: dAnel(a.anel), "class": "estado uf-cor-" + ATLAS.COR_UF[a.uf] }, gEstados);
  });

  // o mar do atlas: linhas de coordenadas a cada 10 graus (a cada 2 com o
  // mapa aproximado), o halo claro da costa e o nome dos oceanos
  (function () {
    function grade(passo, classe) {
      var d = "";
      for (var lng = -120; lng <= 10; lng += passo) {
        d += "M" + proj.x(lng).toFixed(1) + " " + proj.y(40).toFixed(1) + "V" + proj.y(-70).toFixed(1);
      }
      for (var lat = -70; lat <= 40; lat += passo) {
        d += "M" + proj.x(-120).toFixed(1) + " " + proj.y(lat).toFixed(1) + "H" + proj.x(10).toFixed(1);
      }
      elSvg("path", { d: d, "class": classe }, gMar);
    }
    grade(10, "coordenada");
    grade(2, "coordenada fina");
    var costa = aneisUF.map(function (a) { return dAnel(a.anel); }).join("");
    elSvg("path", { d: costa, "class": "divisa" }, gDivisas);
    // o halo é um traço largo e translúcido, caro de redesenhar a cada quadro
    // de arrasto: usa o contorno com poucos pontos (e só no mapa afastado,
    // onde a diferença não aparece)
    var PASSO_HALO = 4; // unidades do mapa entre um ponto e o seguinte
    var halo = aneisUF.map(function (a) {
      var ux = Infinity, uy = Infinity;
      return dAnel(a.anel.filter(function (p) {
        var x = proj.x(p[0]), y = proj.y(p[1]);
        if (Math.abs(x - ux) + Math.abs(y - uy) < PASSO_HALO) return false;
        ux = x; uy = y;
        return true;
      }));
    }).join("");
    elSvg("path", { d: halo, "class": "halo largo" }, gMar);
    elSvg("path", { d: halo, "class": "halo" }, gMar);
    function mar(nome, lng, lat, giro) {
      var x = proj.x(lng), y = proj.y(lat);
      var t = elSvg("text", {
        x: x.toFixed(1), y: y.toFixed(1), "class": "nome-mar",
        transform: "rotate(" + giro + " " + x.toFixed(1) + " " + y.toFixed(1) + ")",
      }, gMar);
      t.textContent = nome;
      return t;
    }
    mar("Oceano Atlântico", -39.3, -26.2, -50);
    mar("Oceano Pacífico", -77.3, -19.2, 0).classList.add("pacifico");
    ATLAS.NOMES_NO_MAPA.forEach(function (n) {
      elSvg("text", { x: proj.x(n[1]).toFixed(1), y: proj.y(n[2]).toFixed(1) }, gNomesUF).textContent = n[0];
    });
  })();

  // pontos das cidades (um <circle> por município, reaproveitado entre
  // partidas); tamanho igual para todos — o tamanho não pode entregar a
  // população — e definido de fato no CSS, na escala do zoom
  var pontos = [];
  DADOS.municipios.forEach(function (m) {
    pontos[m.idx] = elSvg("circle", {
      cx: proj.x(m.lng).toFixed(1),
      cy: proj.y(m.lat).toFixed(1),
      r: "1.2",
      "class": "cidade",
      "data-idx": m.idx,
    }, gCidades);
  });

  // ------------------------------------------------------------------
  // Forma dos municípios (botão Formas): cada município marcado ganha,
  // além do ponto da sede, o polígono do território. Há duas malhas, ambas
  // carregadas só na primeira vez que forem pedidas — quem não usa não paga:
  // a padrão (IBGE qualidade mínima, ~2,4 MB) e a de alta definição (botão
  // Alta definição, IBGE qualidade intermediária, ~9,5 MB), para quem dá zoom.
  var LS_FORMAS = "mapaquiz.formas";
  var LS_FORMAS_HD = "mapaquiz.formas.hd";
  var formasLigadas = false;
  var formasHD = false;
  var ARQUIVO_MALHA = { padrao: "data/malha_municipios.js", hd: "data/malha_municipios_hd.js" };
  var malhas = { padrao: null, hd: null }; // qualidade -> {codigo IBGE: anéis}
  var malhaPedida = { padrao: false, hd: false };
  var formas = []; // idx -> <path>, criado na primeira vez que o município é marcado
  var MARCA_FORMA = /\b(coberta|centro-palpite|achada|faltante)\b/;

  function malhaAtiva() {
    return malhas[formasHD ? "hd" : "padrao"];
  }

  function dMunicipio(id) {
    var malha = malhaAtiva();
    var aneis = malha && malha[id];
    if (!aneis) return null; // sem forma na malha (ex.: município criado depois de 2022)
    return aneis.map(dAnel).join("");
  }

  // Com as Formas ligadas o território ganha a cor do estado (tons mais
  // fortes nos municípios mais populosos) ou, no botão "da população", a
  // mesma cor do ponto. No Onde estou? vale sempre a cor da distância.
  var LS_FORMAS_COR = "mapaquiz.formas.cor";
  var formasCor = "estado";
  function corDaForma(mun, corDoPonto) {
    if (!corDoPonto || formasCor === "pop" || jogoModo === "ondestou") return corDoPonto;
    return ATLAS.corMunicipio(mun.uf, mun.pop);
  }
  function setFormasCor(cor) {
    formasCor = cor === "pop" ? "pop" : "estado";
    marcarBotao("btn-cor-estado", formasCor === "estado");
    marcarBotao("btn-cor-pop", formasCor === "pop");
    svg.classList.toggle("cor-pop", formasCor === "pop");
    try { localStorage.setItem(LS_FORMAS_COR, formasCor); } catch (e) {}
    sincronizarFormas();
    atualizarLegenda();
  }

  // O contorno fino dos municípios que ainda faltam: um <path> por UF (o
  // navegador descarta os que estão fora da tela), montado uma vez por malha.
  var contornos = {}; // UF -> <path>
  function desenharContornos() {
    if (Object.keys(contornos).length) return;
    var porUF = {};
    DADOS.municipios.forEach(function (m) {
      var d = dMunicipio(m.id);
      if (d) porUF[m.uf] = (porUF[m.uf] || "") + d;
    });
    Object.keys(porUF).forEach(function (uf) {
      contornos[uf] = elSvg("path", { d: porUF[uf], "class": "contorno" }, gContornos);
    });
    aplicarRegiaoContornos();
  }
  var regiaoAplicada = null;
  function aplicarRegiaoContornos() {
    Object.keys(contornos).forEach(function (uf) {
      contornos[uf].classList.toggle("fora", !!regiaoAplicada && uf !== regiaoAplicada);
    });
  }

  // Espelha no polígono o estado atual do ponto: mesmas classes de marcação,
  // com a cor de corDaForma — o ponto é a única fonte de verdade.
  function sincronizarForma(mun) {
    if (!formasLigadas || !malhaAtiva()) return;
    var p = pontos[mun.idx];
    var classe = p.getAttribute("class");
    var f = formas[mun.idx];
    if (!MARCA_FORMA.test(classe)) {
      if (f) { f.setAttribute("class", "municipio"); f.style.fill = ""; }
      return;
    }
    if (!f) {
      var d = dMunicipio(mun.id);
      if (!d) { p.setAttribute("data-sem-forma", ""); return; } // fica só o ponto
      f = formas[mun.idx] = elSvg("path", { d: d, "fill-rule": "evenodd", "data-idx": mun.idx }, gMalha);
    }
    f.setAttribute("class", classe.replace("cidade", "municipio"));
    f.style.fill = corDaForma(mun, p.style.fill);
  }
  function sincronizarFormas() {
    if (!formasLigadas || !malhaAtiva()) return;
    svg.classList.add("com-formas");
    desenharContornos();
    DADOS.municipios.forEach(sincronizarForma);
  }

  // Carrega a malha pedida (uma vez) e, quando ela estiver disponível, redesenha
  // as formas — se ainda for essa a qualidade escolhida; a outra fica em cache.
  function carregarMalha(qualidade) {
    if (malhas[qualidade]) { sincronizarFormas(); return; }
    if (malhaPedida[qualidade]) return;
    malhaPedida[qualidade] = true;
    var s = document.createElement("script");
    s.src = ARQUIVO_MALHA[qualidade];
    s.onload = function () {
      malhas[qualidade] = qualidade === "hd" ? window.MALHA_MUNICIPIOS_HD : window.MALHA_MUNICIPIOS;
      sincronizarFormas();
    };
    s.onerror = function () {
      s.remove();
      malhaPedida[qualidade] = false;
      if (qualidade === "hd") {
        setFormasHD(false);
        alert("Não deu para carregar a malha em alta definição (~9,5 MB) — é preciso internet na primeira vez. Ficam as formas normais.");
      } else {
        setFormas(false);
        alert("Não deu para carregar a forma dos municípios (~2,4 MB) — é preciso internet na primeira vez.");
      }
    };
    document.head.appendChild(s);
  }

  function setFormas(ligado) {
    formasLigadas = ligado;
    gMalha.setAttribute("visibility", ligado ? "visible" : "hidden");
    gContornos.setAttribute("visibility", ligado ? "visible" : "hidden");
    if (!ligado) svg.classList.remove("com-formas");
    marcarBotao("btn-formas", ligado);
    $("btn-formas-hd").hidden = !ligado;
    $("cores-formas").hidden = !ligado;
    atualizarLegenda();
    try { localStorage.setItem(LS_FORMAS, ligado ? "1" : "0"); } catch (e) {}
    if (ligado) carregarMalha(formasHD ? "hd" : "padrao");
  }

  // Trocar a qualidade descarta os <path> já desenhados (vieram da outra
  // malha); sincronizarFormas os recria a partir das classes dos pontos.
  function setFormasHD(hd) {
    formasHD = hd;
    marcarBotao("btn-formas-hd", hd);
    try { localStorage.setItem(LS_FORMAS_HD, hd ? "1" : "0"); } catch (e) {}
    formas.forEach(function (f) { f.remove(); });
    formas = [];
    gContornos.innerHTML = "";
    contornos = {};
    if (formasLigadas) carregarMalha(hd ? "hd" : "padrao");
  }

  function caminhoGeodesico(lat, lng, raioKm) {
    var pts = GEO.circuloGeodesico(lat, lng, raioKm);
    return pts.map(function (p, i) {
      return (i === 0 ? "M" : "L") + proj.x(p[1]).toFixed(1) + " " + proj.y(p[0]).toFixed(1);
    }).join("") + "Z";
  }

  // Cor do ponto pela população (escala log de 1 mil a ~11,5 mi = São Paulo):
  // amarelo → laranja → vinho. Os mesmos tons estão na legenda (CSS).
  var COR_POP = [[245, 208, 76], [238, 108, 47], [122, 16, 32]];
  function corPop(pop) {
    var t = (Math.log(Math.max(pop, 1000)) / Math.LN10 - 3) / (7.06 - 3);
    t = Math.max(0, Math.min(1, t)) * (COR_POP.length - 1);
    var i = Math.min(COR_POP.length - 2, Math.floor(t));
    var f = t - i;
    var a = COR_POP[i], b = COR_POP[i + 1];
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * f) + "," +
      Math.round(a[1] + (b[1] - a[1]) * f) + "," +
      Math.round(a[2] + (b[2] - a[2]) * f) + ")";
  }
  function pintarPonto(mun, classe) {
    var p = pontos[mun.idx];
    p.setAttribute("class", "cidade " + classe);
    p.style.fill = corPop(mun.pop);
    sincronizarForma(mun);
  }

  // Cor do palpite no "Onde estou?" pela distância até o secreto: azul
  // (longe) → amarelo → vermelho (perto). Mesmos tons da legenda (CSS).
  var COR_DIST = [[86, 119, 194], [245, 208, 76], [206, 32, 41]];
  function corDist(distKm) {
    var t = (1 - Math.min(distKm, 1500) / 1500) * (COR_DIST.length - 1);
    var i = Math.min(COR_DIST.length - 2, Math.floor(t));
    var f = t - i;
    var a = COR_DIST[i], b = COR_DIST[i + 1];
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * f) + "," +
      Math.round(a[1] + (b[1] - a[1]) * f) + "," +
      Math.round(a[2] + (b[2] - a[2]) * f) + ")";
  }

  // ------------------------------------------------------------------
  // O que o jogador sabe de cada município (js/conhecimento.js): "citou de
  // memória" conta no máximo uma vez por partida — a partida é zerada em
  // iniciar(). Alimenta a página de pontos cegos.
  // ------------------------------------------------------------------
  function registrarCitadas(muns) {
    CONHECIMENTO.citou(muns);
  }

  // Aviso de "os dados locais mudaram" — a sincronização da conta escuta.
  function avisarDados(origem) {
    try {
      document.dispatchEvent(new CustomEvent("mapaquiz:dados", { detail: { origem: origem } }));
    } catch (e) {}
  }

  // ------------------------------------------------------------------
  // Progresso da maratona por região ("BR" ou sigla da UF)
  // ------------------------------------------------------------------
  var LS_MARATONA = "mapaquiz.maratona.v1";
  var LS_MARATONA_CONECTIVOS = "mapaquiz.maratona.conectivos.v1";
  try { $("cfg-maratona-conectivos").checked = localStorage.getItem(LS_MARATONA_CONECTIVOS) === "1"; } catch (e) {}
  function lerMaratonas() {
    try { return JSON.parse(localStorage.getItem(LS_MARATONA)) || {}; }
    catch (e) { return {}; }
  }
  function carregarMaratona(regiao) {
    return lerMaratonas()[regiao] || null;
  }
  function salvarMaratona(regiao, dados) {
    var tudo = lerMaratonas();
    tudo[regiao] = dados;
    try { localStorage.setItem(LS_MARATONA, JSON.stringify(tudo)); } catch (e) {}
    avisarDados("maratona");
  }
  // Zerar deixa uma marca de "zerado em" (em "_zerados", que vai no backup):
  // na sincronização, progresso de outro aparelho anterior à marca não volta.
  var MARATONA_ZERADOS = "_zerados";
  function zerarMaratona(regiao) {
    var tudo = lerMaratonas();
    delete tudo[regiao];
    var z = tudo[MARATONA_ZERADOS] && typeof tudo[MARATONA_ZERADOS] === "object" ? tudo[MARATONA_ZERADOS] : {};
    z[regiao] = new Date().toISOString();
    tudo[MARATONA_ZERADOS] = z;
    try { localStorage.setItem(LS_MARATONA, JSON.stringify(tudo)); } catch (e) {}
    avisarDados("maratona");
  }
  // Cada variante guarda o progresso à parte. Preserva as chaves antigas
  // ("BR", "SP:palavra") e acrescenta ":prefixo" para a variante por 3 letras.
  function chaveMaratona(uf, palavra, prefixo) {
    return (uf || "BR") + (prefixo ? ":prefixo" : palavra ? ":palavra" : "");
  }

  // ------------------------------------------------------------------
  // Formatação
  // ------------------------------------------------------------------
  function fmtInt(n) { return n.toLocaleString("pt-BR"); }
  function fmtPct(x) {
    return (x * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
  }
  function fmtPop(n) {
    if (n >= 1e6) return (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (n >= 1e3) return Math.round(n / 1e3).toLocaleString("pt-BR") + " mil";
    return fmtInt(n);
  }
  function fmtArea(km2) {
    if (km2 >= 1e6) return (km2 / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " mi km²";
    if (km2 >= 1e3) return Math.round(km2 / 1e3).toLocaleString("pt-BR") + " mil km²";
    return Math.round(km2).toLocaleString("pt-BR") + " km²";
  }
  // PIB vem em R$ mil (IBGE): 1e3 = R$ 1 milhão, 1e6 = R$ 1 bilhão…
  function fmtPib(mil) {
    if (mil >= 1e9) return "R$ " + (mil / 1e9).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " tri";
    if (mil >= 1e6) return "R$ " + (mil / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " bi";
    if (mil >= 1e3) return "R$ " + (mil / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    return "R$ " + fmtInt(mil) + " mil";
  }
  function fmtTempo(seg) {
    var m = Math.floor(seg / 60);
    var s = seg % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function nomeUF(m) { return m.nome + " (" + m.uf + ")"; }

  // ------------------------------------------------------------------
  // Região do jogo (Brasil inteiro ou uma UF)
  // ------------------------------------------------------------------
  var NOMES_UF = {
    AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia",
    CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás",
    MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul",
    MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná",
    PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro",
    RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia",
    RR: "Roraima", SC: "Santa Catarina", SE: "Sergipe", SP: "São Paulo",
    TO: "Tocantins",
  };
  Object.keys(NOMES_UF).sort().forEach(function (uf) {
    var op = document.createElement("option");
    op.value = uf;
    op.textContent = "Só " + NOMES_UF[uf] + " (" + uf + ")";
    $("cfg-regiao").appendChild(op);
  });
  function ufDoJogo() {
    var uf = $("cfg-regiao").value;
    return uf === "BR" ? null : uf;
  }

  // esconde os pontos de fora da região da partida
  function aplicarRegiao(uf) {
    DADOS.municipios.forEach(function (m) {
      pontos[m.idx].classList.toggle("fora", !!uf && m.uf !== uf);
    });
    regiaoAplicada = uf;
    aplicarRegiaoContornos();
  }

  function extentDe(lista, margem) {
    var e = { latMin: 90, latMax: -90, lngMin: 180, lngMax: -180 };
    lista.forEach(function (m) {
      if (m.lat < e.latMin) e.latMin = m.lat;
      if (m.lat > e.latMax) e.latMax = m.lat;
      if (m.lng < e.lngMin) e.lngMin = m.lng;
      if (m.lng > e.lngMax) e.lngMax = m.lng;
    });
    e.latMin -= margem; e.latMax += margem; e.lngMin -= margem; e.lngMax += margem;
    return e;
  }

  // aproxima o mapa da região da partida (ou volta ao Brasil inteiro); no
  // Cerco o enquadramento é a vizinhança do alvo, não a UF
  function enquadrarUniverso(jogo) {
    if (jogoModo === "cerco") {
      enquadrarLista([jogo.alvo].concat(jogo.alvos));
      return;
    }
    if (!jogo.cfg.uf) {
      vb = { x: vbBase.x, y: vbBase.y, w: vbBase.w, h: vbBase.h };
      aplicarViewBox();
      return;
    }
    enquadrarLista(jogo.universo);
  }
  function enquadrarLista(lista) {
    var e = extentDe(lista, 0.35);
    var x1 = proj.x(e.lngMin), x2 = proj.x(e.lngMax);
    var y1 = proj.y(e.latMax), y2 = proj.y(e.latMin);
    var ar = vbBase.w / vbBase.h;
    var w = x2 - x1, h = y2 - y1;
    if (w / h > ar) h = w / ar; else w = h * ar;
    w = Math.min(vbBase.w, Math.max(vbBase.w / 40, w));
    h = w / ar;
    var cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    vb.w = w;
    vb.h = h;
    vb.x = Math.max(0, Math.min(vbBase.w - w, cx - w / 2));
    vb.y = Math.max(0, Math.min(vbBase.h - h, cy - h / 2));
    aplicarViewBox();
  }

  // ------------------------------------------------------------------
  // Estado da interface
  // ------------------------------------------------------------------
  var modoAtual = "dist";
  var jogo = null;
  var jogoModo = null;      // modo da partida em andamento
  var jogoChave = null;     // chave de recorde da partida
  var jogoRotulo = null;    // descrição legível da configuração
  var inicioMs = null;
  var timerInt = null;
  var limiteSeg = null;     // limite de tempo da partida em segundos (null = sem limite)
  var elFaixasLista = null; // itens da lista lateral do modo faixas
  var topnChips = null;     // rank -> chip da lista do modo Top N
  var dicasUsadas = 0;      // dicas pedidas na partida (faixas/topn: −1 acerto cada)
  var maratonaContadores = null; // contadores da lista lateral da maratona
  var maratonaTop = null;        // uf -> {idxs, total, achados} das 10 maiores
  var maratonaSeq = 0;           // quantas das maiores o jogador emendou desde o topo
  var maratonaDetalheUF = null;  // UF cujo detalhe (maior que falta) está aberto
  var recentes = [];        // idx dos municípios do último acerto da maratona
  var rotulosRecentes = []; // rótulos <text> desses acertos (somem no próximo)
  var cliqueInicio = null;  // posição do mousedown para distinguir clique de arrasto
  var diarioAtual = null;   // {n, chave} quando a partida é o Desafio do dia
  var ultimoResultado = null; // {texto, url} do fim da última partida (compartilhar)
  // Sorteio da partida (modos que sorteiam: Onde estou?, Onde fica?, Cerco,
  // Ponte, Maior ou menor?): a semente entra no link de desafio — quem abre
  // o link joga exatamente a mesma partida — mas não na chave do recorde.
  var sementePartida = null;  // semente da partida em andamento/terminada
  var sementeDesafio = null;  // {modo, semente} vinda de um link (ou gerada ao copiar)
  var MODOS_COM_SORTEIO = { ondestou: 1, clique: 1, cerco: 1, ponte: 1, maiormenor: 1 };
  var seguinteSugerido = null; // {rotulo, acao} — "próximo passo" oferecido no fim da partida

  var DESCRICOES = {
    dist: "Chute cidades: cada palpite cobre todos os municípios num raio fixo. Cubra o máximo da região antes de acabarem os palpites — ou o tempo.",
    pop: "Cada cidade chutada vira o centro de um círculo que cresce até somar a população — ou o PIB — alvo. Escolha bem para cobrir o máximo da região.",
    faixas: "O mapa é dividido em faixas (ou numa grade de quadrados) e você precisa nomear as maiores cidades de cada uma. A cor da faixa vai se intensificando conforme você acerta.",
    topn: "O modo raiz: cite de memória as N maiores cidades da região — por população ou por PIB. Cada acerto acende a cidade no mapa e mostra a posição no ranking. Jogue livre, contra o relógio ou com um orçamento de palpites — aí só a pontaria conta: cada cidade nova que você cita gasta um palpite, esteja ela no ranking ou não.",
    ondestou: "O jogo sorteia um município secreto e cada palpite responde com a distância e a direção até ele. Encontre-o no menor número de palpites — a cor dos pontos esquenta conforme você chega perto.",
    clique: "O jogo mostra o nome de um município e você clica no mapa onde acha que ele fica. Até 15 km de erro vale 100%; a pontuação cai até zerar em 500 km.",
    maratona: "O desafio definitivo: cite todos os municípios da região, no seu ritmo. O progresso e o tempo ficam salvos neste navegador — pause e continue quando quiser.",
    estudo: "Nada de pontuação: o mapa abre todo revelado para você estudar. Busque qualquer município (ou clique nele) e veja população, PIB, área, posição nos rankings e com quem faz divisa.",
    caminho: "Viagem por divisas: saia da origem e chegue ao destino citando sempre um município que faz divisa com o último. Menos saltos, mais pontos — o jogo compara com o caminho mínimo real.",
    cerco: "Nomeie todos os municípios que fazem divisa com o alvo. Trivial no litoral, brutal no interior.",
    mancha: "Comece por qualquer município e cresça um território contíguo: só vale citar quem faz divisa com a sua mancha.",
    ponte: "Dois municípios sorteados: construa uma corrente de divisas que os conecte. Cada palpite precisa encostar no que já está marcado.",
    maiormenor: "Sem teclado: duas cidades na tela, toque na que tem mais habitantes (ou área, PIB, densidade…). Os pares vão ficando mais parecidos ao longo da partida. No formato Ordene, coloque cinco cidades em ordem.",
  };

  // ícone e nome de cada modo (cabeçalhos da tela de configuração e da partida)
  var INFO_MODOS = {
    dist: { grupo: "cobrir", nome: "Círculos por distância" },
    pop: { grupo: "cobrir", nome: "Círculos por população" },
    faixas: { grupo: "memoria", nome: "Faixas do mapa" },
    topn: { grupo: "memoria", nome: "Top N cidades" },
    ondestou: { grupo: "caca", nome: "Onde estou?" },
    clique: { grupo: "caca", nome: "Onde fica?" },
    maratona: { grupo: "memoria", nome: "Maratona completa" },
    estudo: { grupo: "estudo", nome: "Modo estudo" },
    caminho: { grupo: "divisas", nome: "Caminho por divisas" },
    cerco: { grupo: "divisas", nome: "Cerco" },
    mancha: { grupo: "divisas", nome: "Mancha" },
    ponte: { grupo: "divisas", nome: "Ponte" },
    maiormenor: { grupo: "comece", nome: "Maior ou menor?" },
    diario: { grupo: "caca", nome: "Desafio do dia" },
  };

  // modos que precisam do grafo de divisas (data/vizinhos.js, ~360 KB,
  // carregado sob demanda — quem não joga esses modos não paga nada); o
  // estudo entra porque a ficha de cada município lista os vizinhos
  var MODOS_COM_VIZINHOS = { caminho: 1, cerco: 1, mancha: 1, ponte: 1, estudo: 1 };
  var vizinhosCbs = null; // fila de callbacks enquanto o script carrega
  function carregarVizinhos(cb, silencioso) {
    if (window.VIZINHOS) { if (cb) cb(); return; }
    if (vizinhosCbs) { if (cb) vizinhosCbs.push(cb); return; }
    vizinhosCbs = cb ? [cb] : [];
    var s = document.createElement("script");
    s.src = "data/vizinhos.js";
    s.onload = function () {
      var fila = vizinhosCbs;
      vizinhosCbs = null;
      fila.forEach(function (f) { f(); });
    };
    s.onerror = function () {
      s.remove();
      var esperando = vizinhosCbs.length > 0;
      vizinhosCbs = null; // a próxima tentativa recomeça do zero
      cancelarInicioPendente(); // o Iniciar volta a valer para tentar de novo
      if (!silencioso || esperando) {
        alert("Não deu para carregar o mapa de divisas (~360 KB) — é preciso internet na primeira vez.");
      }
    };
    document.head.appendChild(s);
  }

  // O painel alterna entre três telas: escolha do modo, configuração e partida.
  var TELAS = { modos: "tela-modos", config: "tela-config", jogo: "area-jogo" };
  // Foco ao trocar de tela: leitores de tela e teclado seguem para o início
  // da tela nova (o título; na lista de modos, o Desafio do dia). Na partida
  // o iniciar() ainda leva o foco ao campo de palpite logo depois.
  var FOCO_TELA = { modos: "card-diario", config: "config-titulo", jogo: "jogo-titulo" };
  function mostrarTela(nome) {
    var mudou = $(TELAS[nome]).hidden || document.body.dataset.tela !== nome;
    document.body.dataset.tela = nome; // o CSS monta cada tela em volta do mapa
    Object.keys(TELAS).forEach(function (t) {
      $(TELAS[t]).hidden = t !== nome;
    });
    if (mudou) {
      window.scrollTo(0, 0); // no celular a tela inicial rola a página toda
      var alvoFoco = $(FOCO_TELA[nome]);
      if (alvoFoco) alvoFoco.focus({ preventScroll: true });
    }
    if (nome !== "jogo") $("recentes-maratona").hidden = true;
    if (nome === "modos") {
      escreverGraus();
      atualizarCardDiario();
      atualizarConviteMaratona();
      // o bloco de anúncio do fim da lista só pode ser preenchido com a
      // tela à vista (numa visita por link de desafio ela começa oculta)
      SITE.mostrarAnuncios("modos");
    }
  }

  // ------------------------------------------------------------------
  // Desafio do dia: um "Onde estou?" com o mesmo município secreto para
  // todo mundo, sorteado por uma semente derivada da data (o calendário e
  // o sorteio estão em js/diario.js). Uma jogada por dia; o resultado (e a
  // sequência de dias) fica no localStorage — e a partida em andamento
  // também, a cada palpite, para sair ou recarregar não dar outra chance.
  // ------------------------------------------------------------------
  var LS_DIARIO = "mapaquiz.diario.v1";
  var DIARIO_MIN_POP = 100000;
  var pad2 = DIARIO.pad2;
  // hoje em Brasília: o dia vira à meia-noite de Brasília para todo mundo,
  // não no relógio do aparelho
  function diaDeHoje() {
    var d = DIARIO.agoraBrasilia();
    return { chave: DIARIO.chaveDia(d), n: DIARIO.numeroDia(d) };
  }
  var munsPorIdDiario = null;
  function munDoId(id) {
    if (!munsPorIdDiario) {
      munsPorIdDiario = {};
      DADOS.municipios.forEach(function (m) { munsPorIdDiario[m.id] = m; });
    }
    return munsPorIdDiario[id] || null;
  }
  function secretoDoDia(n) {
    return munDoId(DIARIO.idSecreto(n, MODOS.rngSemente));
  }
  function lerDiario() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(LS_DIARIO)); } catch (e) {}
    return d && d.dias ? d : { dias: {} };
  }
  function salvarDiario(d) {
    try { localStorage.setItem(LS_DIARIO, JSON.stringify(d)); } catch (e) {}
    avisarDados("diario");
  }
  // sequência: dias consecutivos (até hoje ou ontem) com o desafio vencido
  function sequenciaDiario(dados) {
    var d = DIARIO.agoraBrasilia();
    var seq = 0;
    var hoje = dados.dias[DIARIO.chaveDia(d)];
    // hoje ainda não terminou: conta a partir de ontem
    if (!hoje || hoje.emAndamento) d = DIARIO.diaAnterior(d);
    for (;;) {
      var r = dados.dias[DIARIO.chaveDia(d)];
      if (!r || !r.venceu) break;
      seq++;
      d = DIARIO.diaAnterior(d);
    }
    return seq;
  }
  // registro de um dia vindo de backup/Drive: só entra com o formato certo
  function diaValido(d) {
    function numeros(a) { return Array.isArray(a) && a.length <= 50 && a.every(function (x) { return typeof x === "number" && isFinite(x); }); }
    return !!d && typeof d === "object" && !Array.isArray(d) &&
      numeros(d.ids) && numeros(d.dists) && d.ids.length === d.dists.length &&
      (d.dicas === undefined || (Number.isInteger(d.dicas) && d.dicas >= 0 && d.dicas <= 10)) &&
      typeof d.venceu === "boolean" &&
      (d.emAndamento === undefined || typeof d.emAndamento === "boolean") &&
      (d.n === undefined || Number.isInteger(d.n));
  }
  function emojisDiario(res) {
    var s = "";
    (res.dists || []).forEach(function (km) {
      s += km === 0 ? "🎯" : km < 50 ? "🟩" : km < 200 ? "🟨" : km < 500 ? "🟧" : km < 1000 ? "🟥" : "⬛";
    });
    for (var i = 0; i < (res.dicas || 0); i++) s += "💡";
    if (!res.venceu && !res.emAndamento) s += "🏳️";
    return s;
  }
  function textoDiario(n, res, seq) {
    var total = (res.dists || []).length + (res.dicas || 0);
    return "🗺️ Mapa Quiz · Desafio #" + n + " (" + DIARIO.ddmm(diarioAtual.chave) + ")\n" +
      emojisDiario(res) + " " + (res.venceu
        ? total + (total === 1 ? " palpite" : " palpites")
        : "não achei") +
      (seq > 1 ? "\n🔥 " + seq + " dias seguidos" : "");
  }
  // os números de todos os seus desafios do dia; a faixa de hoje em destaque
  function estatisticasDiario(dados, resHoje) {
    var e = DIARIO.estatisticas(dados.dias);
    var maior = Math.max.apply(null, e.faixas.concat(1));
    var faixaHoje = resHoje.venceu ? DIARIO.faixaDe(resHoje) : -1;
    function numero(v, rotulo) { return "<div><b>" + v + "</b><small>" + rotulo + "</small></div>"; }
    return "<div class='diario-numeros'>" +
      numero(e.jogados, e.jogados === 1 ? "jogado" : "jogados") +
      numero(fmtPct(e.jogados ? e.vitorias / e.jogados : 0), "de acerto") +
      numero(e.melhorSequencia, "melhor sequência") + "</div>" +
      (e.vitorias === 0 ? "" :
        "<div class='diario-faixas'><div class='diario-faixas-titulo'>Palpites até achar</div>" +
        e.faixas.map(function (n, i) {
          var f = DIARIO.FAIXAS[i];
          return "<div class='diario-faixa" + (i === faixaHoje ? " hoje" : "") + "'><span>" +
            (f[1] === Infinity ? f[0] + "+" : f[0] + "–" + f[1]) + "</span><i style='width:" +
            Math.round(70 * n / maior) + "%'></i><b>" + n + "</b></div>";
        }).join("") + "</div>");
  }
  function tempoAteAmanha() {
    var seg = DIARIO.segundosAteAmanha();
    return Math.floor(seg / 3600) + "h" + pad2(Math.floor(seg / 60) % 60) + "min" + pad2(seg % 60) + "s";
  }
  var relogioDiario = null;     // relógio do fim da partida do diário
  var relogioCardDiario = null; // relógio do cartão na lista de modos
  function atualizarCardDiario() {
    var card = $("card-diario");
    if (!card) return;
    var hoje = diaDeHoje();
    var dados = lerDiario();
    var res = dados.dias[hoje.chave];
    var feito = !!res && !res.emAndamento;
    var seq = sequenciaDiario(dados);
    var txtSeq = seq + (seq === 1 ? " dia seguido" : " dias seguidos");
    $("diario-num").textContent = "#" + hoje.n + " · " + DIARIO.ddmm(hoje.chave);
    card.classList.toggle("jogado", feito);
    clearInterval(relogioCardDiario);
    // o relógio só anda com a lista de modos à vista (mostrarTela refaz o
    // cartão ao voltar); na virada do dia o cartão passa para o desafio novo
    function relogio() {
      if ($("tela-modos").hidden) { clearInterval(relogioCardDiario); return; }
      if (diaDeHoje().chave !== hoje.chave) { atualizarCardDiario(); return; }
      if (feito) $("diario-status").textContent = (seq > 0 ? txtSeq + " · " : "") + "próximo em " + tempoAteAmanha();
    }
    if (feito) {
      var total = (res.dists || []).length + (res.dicas || 0);
      $("diario-titulo").textContent = res.venceu
        ? "Feito! Achou em " + total + (total === 1 ? " palpite" : " palpites")
        : "Hoje não deu — amanhã tem outro";
      $("diario-sub").textContent = emojisDiario(res) + " · toque para rever o mapa";
    } else if (res) {
      $("diario-titulo").textContent = "Continue o desafio de hoje";
      $("diario-sub").textContent = (emojisDiario(res) || "Nenhum palpite ainda") + " · o secreto continua esperando";
      $("diario-status").textContent = "Continuar";
    } else {
      $("diario-titulo").textContent = "Ache o município secreto de hoje";
      $("diario-sub").textContent = "O mesmo para todo mundo, um por dia. Cada palpite diz a distância e a direção.";
      $("diario-status").textContent = seq > 0
        ? txtSeq + " — jogue hoje para manter"
        : "Jogar agora";
    }
    relogio();
    relogioCardDiario = setInterval(relogio, 1000);
  }
  // Refazendo uma partida gravada do diário: o mapa e o placar voltam, mas
  // nada conta de novo (pontos cegos, métricas, sincronização da conta).
  var refazendoDiario = false;
  var modoAntesDoDiario = null; // o modo da tela de configuração, para voltar a ele
  function iniciarDiario() {
    var hoje = diaDeHoje();
    abandonarJogo();
    modoAntesDoDiario = modoAtual;
    modoAtual = "diario";
    diarioAtual = { n: hoje.n, chave: hoje.chave, secreto: secretoDoDia(hoje.n) };
    // dia já começado (ou já jogado): refaz as dicas e os palpites gravados,
    // pelo código IBGE — sair ou recarregar continua de onde parou
    var res = lerDiario().dias[diarioAtual.chave];
    refazendoDiario = !!res;
    try {
      iniciar();
      if (res && jogo) {
        for (var i = 0; i < Math.min(res.dicas || 0, 3); i++) pedirDica();
        (res.ids || []).forEach(function (id) {
          var m = munDoId(id);
          if (m && jogo && !jogo.encerrado) palpitarOnde(null, m);
        });
        // terminado sem acertar (desistiu): mostra o resultado do mesmo jeito
        if (!res.emAndamento && jogo && !jogo.encerrado) fimDeJogo(true);
      }
    } finally {
      refazendoDiario = false;
    }
  }
  function registroDiario() {
    return {
      n: diarioAtual.n,
      venceu: jogo.venceu,
      ids: jogo.palpites.map(function (p) { return p.mun.id; }),
      dists: jogo.palpites.map(function (p) { return Math.round(p.distKm); }),
      dicas: jogo.dicasDadas,
    };
  }
  // grava a partida do dia a cada palpite ou dica (marcada emAndamento)
  function salvarDiarioEmAndamento() {
    if (!diarioAtual || refazendoDiario || !jogo || jogo.encerrado) return;
    var dados = lerDiario();
    var atual = dados.dias[diarioAtual.chave];
    if (atual && !atual.emAndamento) return; // já terminou (em outra aba)
    var reg = registroDiario();
    // outro aparelho (via sincronização) já foi mais longe: não encolhe
    if (atual && Array.isArray(atual.ids) && atual.ids.length > reg.ids.length) return;
    reg.emAndamento = true;
    dados.dias[diarioAtual.chave] = reg;
    salvarDiario(dados);
  }
  // grava o resultado do dia (só uma vez) e devolve o registro
  function registrarDiario() {
    var dados = lerDiario();
    var k = diarioAtual.chave;
    if (!dados.dias[k] || dados.dias[k].emAndamento) {
      dados.dias[k] = registroDiario();
      salvarDiario(dados);
      if (!refazendoDiario) {
        SITE.rastrear("diario_jogado", { numero: diarioAtual.n, venceu: jogo.venceu, palpites: jogo.totalPalpites() });
      }
    }
    return dados.dias[k];
  }

  // Sair de uma partida (trocar de tela ou de modo): a maratona salva antes,
  // o mapa volta ao Brasil inteiro e as camadas de jogo são limpas.
  function abandonarJogo() {
    if (jogo && !jogo.encerrado) salvarProgressoMaratona();
    cancelarInicioPendente();
    // saindo do desafio do dia (cada palpite já ficou gravado): o modo volta
    // a ser o da tela de configuração
    if (diarioAtual || modoAtual === "diario") {
      diarioAtual = null;
      if (modoAtual === "diario") modoAtual = modoAntesDoDiario || "ondestou";
    }
    clearInterval(timerInt);
    jogo = null;
    document.body.classList.remove("jogo-ativo");
    atualizarLegenda();
    svg.classList.remove("modo-clique");
    limparCamadasDeJogo();
    aplicarRegiao(null);
    vb = { x: vbBase.x, y: vbBase.y, w: vbBase.w, h: vbBase.h };
    aplicarViewBox();
  }

  // a legenda acompanha o que está pintado: distância no Onde estou?, os
  // quatro tons de cada estado com as Formas, ou a escala de população
  function atualizarLegenda() {
    var porEstado = formasLigadas && formasCor === "estado";
    var semPop = !jogo || jogoModo === "ondestou" || jogoModo === "clique";
    $("legenda-dist").hidden = !jogo || jogoModo !== "ondestou";
    $("legenda-estado").hidden = semPop || !porEstado;
    $("legenda-pop").hidden = semPop || porEstado;
  }

  function selecionarModo(modo) {
    modoAtual = modo;
    abandonarJogo();
    document.querySelectorAll(".config-modo").forEach(function (div) {
      div.hidden = div.dataset.modo !== modo;
    });
    $("config-icone").className = "cor-grupo grupo-" + INFO_MODOS[modo].grupo;
    $("config-titulo").textContent = INFO_MODOS[modo].nome;
    $("descricao-modo").textContent = DESCRICOES[modo];
    $("btn-desafio").hidden = modo === "maratona" || modo === "estudo";
    // uma semente de link só vale para o modo do link
    if (sementeDesafio && sementeDesafio.modo !== modo) {
      sementeDesafio = null;
      $("desafio-banner").hidden = true;
    }
    // o formulário começa dobrado: a configuração recomendada já está nele
    // (maratona e estudo só têm a região, que fica sempre à vista)
    setPersonalizar(false);
    $("btn-personalizar").hidden = modo === "estudo"; // a maratona tem a variante por palavra
    // já deixa o grafo de divisas baixando em segundo plano
    if (MODOS_COM_VIZINHOS[modo]) carregarVizinhos(null, true);
    atualizarRecordeUI();
    mostrarTela("config");
  }

  // ------------------------------------------------------------------
  // Configuração
  // ------------------------------------------------------------------
  function num(id, min, max) {
    var v = parseInt($(id).value, 10);
    if (isNaN(v)) v = min;
    v = Math.max(min, Math.min(max, v));
    $(id).value = v;
    return v;
  }

  // rótulos dos seletores de porte (ondestou, clique, cerco, ponte, maior ou menor)
  var NOME_POOL = {
    500000: "500 mil+ hab.", 100000: "100 mil+ hab.", 50000: "50 mil+ hab.",
    20000: "20 mil+ hab.", 0: "qualquer porte",
  };
  // rótulos das métricas do Maior ou menor?
  var NOME_METRICA = {
    pop: "população", area: "área", pib: "PIB", densidade: "densidade",
    pibpc: "PIB per capita", lat: "norte–sul", lng: "oeste–leste",
  };

  // Interpreta um campo de texto que deve conter exatamente um município
  // (origem/destino do caminho, alvo do cerco). Devolve {mun} ou {erro}.
  function lerCidadeCampo(id, rotulo) {
    var res = DADOS.buscar($(id).value);
    if (res.status === "ok") return { mun: res.municipios[0] };
    if (res.status === "ambiguo") {
      return { erro: "Há mais de uma cidade com esse nome para " + rotulo +
        " — especifique a UF (ex.: " + res.municipios[0].nome + ", " + res.municipios[0].uf + ")." };
    }
    return { erro: "Não encontrei a cidade de " + rotulo + ". Confira o nome (ex.: Campinas, SP)." };
  }

  // Lê o limite da partida (nº de palpites ou tempo) dos modos de círculos,
  // gravando o campo escolhido em cfg. A parte de chave preserva o formato
  // antigo ("|palpites=N") para não invalidar recordes já salvos.
  function lerLimite(prefixo, cfg) {
    if ($("cfg-" + prefixo + "-limite").value === "tempo") {
      cfg.tempoMin = num("cfg-" + prefixo + "-tempo", 1, 240);
      return { chave: "|tempo=" + cfg.tempoMin, rotulo: cfg.tempoMin + " min (palpites ilimitados)" };
    }
    cfg.palpites = num("cfg-" + prefixo + "-palpites", 1, 100);
    return { chave: "|palpites=" + cfg.palpites, rotulo: cfg.palpites + " palpites" };
  }

  // Lê e valida a configuração do modo atual. Devolve {cfg, chave, rotulo}
  // ou {erro} (ex.: centro dos anéis não reconhecido). A UF da região entra
  // sempre no fim da chave ("|uf=SP"; Brasil inteiro fica sem sufixo, como
  // nas chaves antigas).
  function lerConfig() {
    var uf = ufDoJogo();
    var sufChave = uf ? "|uf=" + uf : "";
    var sufRotulo = uf ? " · só " + NOMES_UF[uf] : "";
    if (modoAtual === "dist") {
      var cfgD = {
        raio: num("cfg-dist-raio", 10, 2000),
        metrica: $("cfg-dist-metrica").value,
        homonimos: $("cfg-dist-homonimos").checked,
        bloqueio: $("cfg-dist-bloqueio").checked,
        uf: uf || undefined,
      };
      var limD = lerLimite("dist", cfgD);
      return {
        cfg: cfgD,
        chave: "dist|raio=" + cfgD.raio + limD.chave + "|metrica=" + cfgD.metrica +
          (cfgD.homonimos ? "|homonimos=1" : "") + (cfgD.bloqueio ? "|bloqueio=1" : "") + sufChave,
        rotulo: "Círculos por distância · raio " + cfgD.raio + " km · " + limD.rotulo +
          " · objetivo: " + (cfgD.metrica === "pop" ? "população" :
            cfgD.metrica === "area" ? "área" :
            cfgD.metrica === "pib" ? "PIB" : "nº de cidades") +
          (cfgD.homonimos ? " · homônimas juntas" : "") +
          (cfgD.bloqueio ? " · coberta não vale" : "") + sufRotulo,
      };
    }
    if (modoAtual === "pop") {
      var cfgP = {
        metrica: $("cfg-pop-metrica").value,
        homonimos: $("cfg-pop-homonimos").checked,
        bloqueio: $("cfg-pop-bloqueio").checked,
        uf: uf || undefined,
      };
      // o alvo por população mantém o formato antigo da chave ("pop|alvo=N")
      // para não invalidar recordes já salvos; o PIB (em R$ bilhões no campo,
      // R$ mil no motor) entra com o marcador de métrica
      var chaveAlvoP, alvoTxtP;
      if (cfgP.metrica === "pib") {
        var alvoBi = num("cfg-pop-alvo-pib", 1, 10000);
        cfgP.pibAlvo = alvoBi * 1e6; // R$ bilhões -> R$ mil
        chaveAlvoP = "pop|metrica=pib|alvo=" + alvoBi;
        alvoTxtP = "PIB de R$ " + fmtInt(alvoBi) + " bi por círculo";
      } else {
        cfgP.popAlvo = num("cfg-pop-alvo", 10000, 100000000);
        chaveAlvoP = "pop|alvo=" + cfgP.popAlvo;
        alvoTxtP = fmtInt(cfgP.popAlvo) + " hab. por círculo";
      }
      var limP = lerLimite("pop", cfgP);
      return {
        cfg: cfgP,
        chave: chaveAlvoP + limP.chave +
          (cfgP.homonimos ? "|homonimos=1" : "") + (cfgP.bloqueio ? "|bloqueio=1" : "") + sufChave,
        rotulo: "Círculos por população · " + alvoTxtP + " · " +
          limP.rotulo + (cfgP.homonimos ? " · homônimas juntas" : "") +
          (cfgP.bloqueio ? " · coberta não vale" : "") + sufRotulo,
      };
    }
    if (modoAtual === "ondestou" || modoAtual === "clique") {
      var minPop = parseInt($(modoAtual === "ondestou" ? "cfg-onde-pool" : "cfg-clique-pool").value, 10) || 0;
      var pool = DADOS.municipios.filter(function (m) {
        return m.pop >= minPop && (!uf || m.uf === uf);
      });
      var nomePool = NOME_POOL[minPop];
      if (modoAtual === "ondestou") {
        if (pool.length < 2) {
          return { erro: "A região não tem municípios suficientes desse porte para o sorteio — escolha um porte menor." };
        }
        return {
          cfg: { minPop: minPop, uf: uf || undefined },
          chave: "ondestou|pool=" + minPop + sufChave,
          rotulo: "Onde estou? · secreto de " + nomePool + " (" + fmtInt(pool.length) + " possíveis)" + sufRotulo,
        };
      }
      if (pool.length === 0) {
        return { erro: "A região não tem municípios desse porte — escolha um porte menor." };
      }
      var rodadas = Math.min(num("cfg-clique-rodadas", 3, 50), pool.length);
      return {
        cfg: { minPop: minPop, rodadas: rodadas, uf: uf || undefined },
        chave: "clique|pool=" + minPop + "|rodadas=" + rodadas + sufChave,
        rotulo: "Onde fica? · " + rodadas + " rodadas · cidades de " + nomePool + sufRotulo,
      };
    }
    if (modoAtual === "maratona") {
      var variante = $("cfg-maratona-variante").value;
      var palavra = variante === "palavra";
      var prefixo = variante === "prefixo";
      return {
        cfg: { uf: uf || undefined, palavra: palavra || undefined, prefixo: prefixo || undefined,
          incluirConectivos: palavra && $("cfg-maratona-conectivos").checked },
        chave: "maratona" + (prefixo ? "|prefixo" : palavra ? "|palavra" : "") + sufChave,
        rotulo: (prefixo ? "Maratona por 3 letras: todos os municípios" : palavra ? "Maratona por palavra: todos os municípios" : "Maratona: todos os municípios") +
          (uf ? " de " + NOMES_UF[uf] : " do Brasil"),
      };
    }
    if (modoAtual === "estudo") {
      return {
        cfg: { uf: uf || undefined },
        chave: "estudo" + sufChave,
        rotulo: "Modo estudo: " + (uf ? NOMES_UF[uf] : "Brasil inteiro"),
      };
    }
    if (modoAtual === "caminho") {
      var origem = lerCidadeCampo("cfg-caminho-origem", "origem");
      if (origem.erro) return origem;
      var destino = lerCidadeCampo("cfg-caminho-destino", "destino");
      if (destino.erro) return destino;
      if (origem.mun.idx === destino.mun.idx) {
        return { erro: "Origem e destino são o mesmo município — escolha dois diferentes." };
      }
      if (uf && (origem.mun.uf !== uf || destino.mun.uf !== uf)) {
        return { erro: "Origem e destino precisam ficar em " + NOMES_UF[uf] +
          " — ou jogue com o Brasil inteiro." };
      }
      return {
        cfg: { origem: origem.mun, destino: destino.mun, uf: uf || undefined },
        chave: "caminho|de=" + origem.mun.id + "|para=" + destino.mun.id + sufChave,
        rotulo: "Caminho por divisas: " + nomeUF(origem.mun) + " → " + nomeUF(destino.mun) + sufRotulo,
      };
    }
    if (modoAtual === "cerco") {
      if ($("cfg-cerco-alvo").value.trim()) {
        var alvoC = lerCidadeCampo("cfg-cerco-alvo", "o município cercado");
        if (alvoC.erro) return alvoC;
        // com alvo escolhido, a região não importa (os vizinhos valem de
        // qualquer UF) — a chave fica sem o sufixo
        return {
          cfg: { alvo: alvoC.mun },
          chave: "cerco|alvo=" + alvoC.mun.id,
          rotulo: "Cerco: os vizinhos de " + nomeUF(alvoC.mun),
        };
      }
      var poolCerco = parseInt($("cfg-cerco-pool").value, 10) || 0;
      return {
        cfg: { minPop: poolCerco, uf: uf || undefined },
        chave: "cerco|pool=" + poolCerco + sufChave,
        rotulo: "Cerco: vizinhos de um município sorteado de " + NOME_POOL[poolCerco] + sufRotulo,
      };
    }
    if (modoAtual === "mancha") {
      var cfgM = { uf: uf || undefined };
      var chaveM = "mancha";
      var rotuloM = "Mancha: território contíguo por divisas";
      if ($("cfg-mancha-limite").value === "tempo") {
        cfgM.tempoMin = num("cfg-mancha-tempo", 1, 240);
        chaveM += "|tempo=" + cfgM.tempoMin;
        rotuloM += " · " + cfgM.tempoMin + " min";
      } else {
        rotuloM += " · sem limite de tempo";
      }
      return { cfg: cfgM, chave: chaveM + sufChave, rotulo: rotuloM + sufRotulo };
    }
    if (modoAtual === "ponte") {
      var poolPonte = parseInt($("cfg-ponte-pool").value, 10) || 0;
      return {
        cfg: { minPop: poolPonte, uf: uf || undefined },
        chave: "ponte|pool=" + poolPonte + sufChave,
        rotulo: "Ponte: ligar dois municípios sorteados de " + NOME_POOL[poolPonte] + sufRotulo,
      };
    }
    if (modoAtual === "maiormenor") {
      var formato = $("cfg-mm-formato").value === "ordene" ? "ordene" : "duelo";
      var metricaMM = $("cfg-mm-metrica").value;
      if (!MODOS.METRICAS[metricaMM]) metricaMM = "pop";
      var poolMM = parseInt($("cfg-mm-pool").value, 10) || 0;
      var rodadasMM = num("cfg-mm-rodadas", 3, 50);
      var nomeMetrica = NOME_METRICA[metricaMM];
      return {
        cfg: { formato: formato, metrica: metricaMM, rodadas: rodadasMM, minPop: poolMM, uf: uf || undefined },
        chave: "maiormenor|formato=" + formato + "|metrica=" + metricaMM + "|rodadas=" + rodadasMM +
          "|pool=" + poolMM + sufChave,
        rotulo: (formato === "ordene" ? "Ordene 5 cidades" : "Maior ou menor? · duelo") +
          " · " + nomeMetrica + " · " + rodadasMM + " rodadas · cidades de " + NOME_POOL[poolMM] + sufRotulo,
      };
    }
    if (modoAtual === "topn") {
      var cfgT = {
        n: num("cfg-topn-n", 5, 500),
        metrica: $("cfg-topn-metrica").value,
        uf: uf || undefined,
      };
      // por população a chave mantém o formato antigo ("topn|n=N"), para não
      // invalidar recordes já salvos
      var chaveT = "topn|n=" + cfgT.n + (cfgT.metrica === "pib" ? "|metrica=pib" : "");
      var rotuloT = "As " + cfgT.n + " maiores cidades" + (cfgT.metrica === "pib" ? " por PIB" : "");
      var limiteT = $("cfg-topn-limite").value;
      if (limiteT === "tempo") {
        cfgT.tempoMin = num("cfg-topn-tempo", 1, 240);
        chaveT += "|tempo=" + cfgT.tempoMin;
        rotuloT += " · contra o relógio: " + cfgT.tempoMin + " min";
      } else if (limiteT === "palpites") {
        cfgT.palpites = num("cfg-topn-palpites", 1, 2000);
        chaveT += "|palpites=" + cfgT.palpites;
        rotuloT += " · sem relógio, com " + cfgT.palpites +
          (cfgT.palpites === 1 ? " palpite" : " palpites");
      }
      return { cfg: cfgT, chave: chaveT + sufChave, rotulo: rotuloT + sufRotulo };
    }
    var cfgF = {
      tipo: $("cfg-faixas-tipo").value,
      largura: num("cfg-faixas-largura", 50, 2000),
      topN: num("cfg-faixas-topn", 1, 10),
      uf: uf || undefined,
    };
    var chave = "faixas|tipo=" + cfgF.tipo + "|largura=" + cfgF.largura + "|top=" + cfgF.topN;
    var nomeTipo = { lat: "Faixas de latitude", lng: "Faixas de longitude", aneis: "Anéis concêntricos", grade: "Grade lat × lng" }[cfgF.tipo];
    var rotulo = nomeTipo + " · " + cfgF.largura + " km · " + cfgF.topN + " maiores cidades por " +
      (cfgF.tipo === "grade" ? "célula" : "faixa");
    if (cfgF.tipo === "aneis") {
      var res = DADOS.buscar($("cfg-faixas-centro").value);
      if (res.status === "ok") {
        cfgF.centro = res.municipios[0];
        chave += "|centro=" + cfgF.centro.id;
        rotulo = "Anéis de " + cfgF.largura + " km em volta de " + nomeUF(cfgF.centro) +
          " · " + cfgF.topN + " maiores cidades por anel";
      } else if (res.status === "ambiguo") {
        return { erro: "Há mais de uma cidade com esse nome para o centro dos anéis — especifique a UF (ex.: " +
          res.municipios[0].nome + ", " + res.municipios[0].uf + ")." };
      } else {
        return { erro: "Não encontrei a cidade do centro dos anéis. Confira o nome (ex.: Brasília, DF)." };
      }
    }
    if ($("cfg-faixas-limite").value === "tempo") {
      cfgF.tempoMin = num("cfg-faixas-tempo", 1, 240);
      chave += "|tempo=" + cfgF.tempoMin;
      rotulo += " · contra o relógio: " + cfgF.tempoMin + " min";
    }
    return { cfg: cfgF, chave: chave + sufChave, rotulo: rotulo + sufRotulo };
  }

  function atualizarRecordeUI() {
    $("rotulo-maratona-conectivos").hidden = $("cfg-maratona-variante").value !== "palavra";
    var lido = lerConfig();
    var el = $("recorde-atual");
    $("btn-iniciar").textContent = "Iniciar jogo";
    atualizarResumoConfig(lido);
    if (lido.erro) {
      el.innerHTML = lido.erro;
      if ($("config-avancado").hidden) setPersonalizar(true); // o erro está num campo dobrado
      return;
    }
    if (modoAtual === "maratona") {
      // na maratona o "recorde" é o próprio progresso salvo da região
      var regiao = ufDoJogo() || "BR";
      var total = ufDoJogo()
        ? DADOS.municipios.filter(function (m) { return m.uf === regiao; }).length
        : DADOS.total;
      var prog = carregarMaratona(chaveMaratona(ufDoJogo(), lido.cfg.palavra, lido.cfg.prefixo));
      var n = prog && prog.ids ? prog.ids.length : 0;
      var qual = lido.cfg.prefixo ? "maratona por 3 letras" : lido.cfg.palavra ? "maratona por palavra" : "maratona";
      // onde o progresso está guardado: só aqui, ou também na conta Google
      var conta = window.CONTA ? CONTA.estado() : { disponivel: false };
      var onde = !conta.disponivel ? ""
        : conta.ligado
        ? "<br>" + (conta.pendente ? "Sincronização pendente" : "Sincronizado com a conta Google" +
            (conta.ultimaSync ? " " + CONTA.tempoDesde(conta.ultimaSync) : "")) + "."
        : "<br>Salvo <b>só neste aparelho</b> — <a href='#' id='link-conta-maratona'>entre com Google</a> para continuar no celular e no computador.";
      el.innerHTML = (n === 0
        ? "Você ainda não começou a " + qual + " desta região (" + fmtInt(total) + " municípios te esperam)."
        : "Progresso salvo na " + qual + ": <b>" + fmtInt(n) + "</b> de " + fmtInt(total) +
          " municípios (<b>" + fmtPct(n / total) + "</b>) em " + fmtTempo(prog.tempoSeg || 0) + ".") + onde;
      var link = $("link-conta-maratona");
      if (link) link.addEventListener("click", function (ev) { ev.preventDefault(); abrirRecordes(); });
      $("btn-iniciar").textContent = n === 0 ? "Iniciar maratona" : "Continuar maratona";
      return;
    }
    if (modoAtual === "estudo") {
      el.innerHTML = "Modo livre: sem pontuação, sem relógio, sem recordes — só você e o mapa.";
      $("btn-iniciar").textContent = "Abrir o modo estudo";
      return;
    }
    var rec = RECORDES.obter(lido.chave);
    if (!rec) {
      el.innerHTML = "Você ainda não jogou nesta configuração.";
    } else {
      el.innerHTML = "Seu recorde nesta configuração: <b>" + fmtPct(rec.pct) + "</b>" +
        (rec.placar ? " (" + RECORDES.escaparHtml(rec.placar) + ")" : "") +
        " · tempo " + fmtTempo(rec.tempoSeg) +
        " · " + RECORDES.escaparHtml(rec.jogos) + (rec.jogos === 1 ? " jogo" : " jogos") +
        (RECORDES.ehAtual(rec) ? "" : " · versão antiga das regras/dados");
    }
  }

  // resumo da configuração atual (acima do formulário dobrado)
  function atualizarResumoConfig(lido) {
    var el = $("resumo-config");
    if (!lido || lido.erro) { el.textContent = ""; return; }
    var info = INFO_MODOS[modoAtual];
    var sub = lido.rotulo;
    if (info && sub.indexOf(info.nome) === 0) sub = sub.slice(info.nome.length).replace(/^\s*[:·]\s*/, "");
    el.textContent = sub;
  }

  // ------------------------------------------------------------------
  // Partida
  // ------------------------------------------------------------------
  function limparCamadasDeJogo() {
    zoomMaxRotulos = Infinity;
    atualizarRotulosFaixas();
    gFaixas.innerHTML = "";
    gCirculos.innerHTML = "";
    gMarcas.innerHTML = "";
    recentes = [];
    rotulosRecentes = [];
    pontos.forEach(function (p) {
      p.setAttribute("class", "cidade");
      p.style.fill = "";
    });
    formas.forEach(function (f) {
      f.setAttribute("class", "municipio");
      f.style.fill = "";
    });
  }

  // Início que espera o grafo de divisas ou a sincronização da conta: um só
  // por vez (o Iniciar fica desligado), e cancelado se o jogador sair da tela —
  // o retorno atrasado não pode abrir uma partida que ninguém pediu mais,
  // nem gastar duas vezes a semente de um link de desafio.
  var inicioPendente = null;
  function esperarInicio(sincronizou) {
    inicioPendente = { inicioPendente: true, sincronizou: !!sincronizou };
    $("btn-iniciar").disabled = true;
    return inicioPendente;
  }
  function cancelarInicioPendente() {
    if (!inicioPendente) return;
    inicioPendente = null;
    $("btn-iniciar").disabled = false;
  }

  function iniciar(retomada) {
    // retomada: o token de esperarInicio (os cliques chegam com o evento)
    var pend = retomada && retomada.inicioPendente ? retomada : null;
    if (pend && pend !== inicioPendente) return; // cancelado (saiu da tela) ou substituído
    if (!pend && inicioPendente) return;         // já há um início esperando
    cancelarInicioPendente();
    var lido;
    if (modoAtual === "diario") {
      if (!diarioAtual) return;
      lido = {
        cfg: { minPop: DIARIO_MIN_POP, secreto: diarioAtual.secreto },
        chave: "diario|n=" + diarioAtual.n,
        rotulo: "Desafio do dia #" + diarioAtual.n + " · município secreto de " +
          NOME_POOL[DIARIO_MIN_POP],
      };
    } else {
      diarioAtual = null;
      lido = lerConfig();
      if (lido.erro) {
        atualizarRecordeUI();
        return;
      }
    }
    // os modos de divisas dependem do grafo de vizinhos: carrega e volta aqui
    if (MODOS_COM_VIZINHOS[modoAtual] && !window.VIZINHOS) {
      var espera = esperarInicio(pend && pend.sincronizou);
      carregarVizinhos(function () { iniciar(espera); });
      return;
    }
    // com a conta ligada, a maratona busca antes o progresso feito em outro
    // aparelho (com prazo curto: a rede não segura a partida) e volta aqui
    if (modoAtual === "maratona" && window.CONTA && CONTA.estado().ligado && !(pend && pend.sincronizou)) {
      var esperaConta = esperarInicio(true);
      $("btn-iniciar").textContent = "Buscando seu progresso…";
      CONTA.sincronizarNoGesto("inicio", 6000, function () {
        if (esperaConta !== inicioPendente) return; // saiu da tela ou cancelou
        atualizarRecordeUI();
        iniciar(esperaConta);
      });
      return;
    }
    limparCamadasDeJogo();
    jogoModo = modoAtual;
    jogoChave = lido.chave;
    jogoRotulo = lido.rotulo;
    var tempoPrevio = 0;
    // semente do sorteio: a do link de desafio (uma vez só) ou uma nova
    sementePartida = null;
    if (MODOS_COM_SORTEIO[modoAtual] && !(modoAtual === "cerco" && lido.cfg.alvo)) {
      if (sementeDesafio && sementeDesafio.modo === modoAtual) {
        sementePartida = sementeDesafio.semente;
        sementeDesafio = null;
        $("desafio-banner").hidden = true;
      } else {
        sementePartida = MODOS.novaSemente();
      }
      lido.cfg.semente = sementePartida;
    }
    if (modoAtual === "dist") jogo = new MODOS.JogoCirculosDistancia(lido.cfg);
    else if (modoAtual === "maiormenor") {
      jogo = lido.cfg.formato === "ordene"
        ? new MODOS.JogoOrdene(lido.cfg)
        : new MODOS.JogoMaiorMenor(lido.cfg);
    }
    else if (modoAtual === "pop") jogo = new MODOS.JogoCirculosPopulacao(lido.cfg);
    else if (modoAtual === "topn") jogo = new MODOS.JogoTopN(lido.cfg);
    else if (modoAtual === "ondestou" || modoAtual === "diario") {
      jogo = new MODOS.JogoOndeEstou(lido.cfg);
      jogoModo = "ondestou"; // o diário joga com o motor e a interface do Onde estou?
    }
    else if (modoAtual === "clique") jogo = new MODOS.JogoClique(lido.cfg);
    else if (modoAtual === "caminho") jogo = new MODOS.JogoCaminho(lido.cfg);
    else if (modoAtual === "cerco") jogo = new MODOS.JogoCerco(lido.cfg);
    else if (modoAtual === "mancha") jogo = new MODOS.JogoMancha(lido.cfg);
    else if (modoAtual === "ponte") jogo = new MODOS.JogoPonte(lido.cfg);
    else if (modoAtual === "estudo") jogo = new MODOS.JogoEstudo(lido.cfg);
    else if (modoAtual === "maratona") {
      var prog = carregarMaratona(chaveMaratona(lido.cfg.uf, lido.cfg.palavra, lido.cfg.prefixo));
      lido.cfg.idsIniciais = prog && prog.ids ? prog.ids : [];
      lido.cfg.termosIniciais = MODOS.JogoMaratona.termosSalvos(prog);
      lido.cfg.historicoTermosParcial = historicoTermosParcial(prog);
      tempoPrevio = prog && prog.tempoSeg ? prog.tempoSeg : 0;
      maratonaUltimos = prog && Array.isArray(prog.ultimos) ? prog.ultimos : [];
      maratonaSalvaEm = Date.now(); // o próximo salvamento automático é daqui a 30 s
      jogo = new MODOS.JogoMaratona(lido.cfg);
    } else jogo = new MODOS.JogoFaixas(lido.cfg);
    if (jogo.erroInicial) {
      // ex.: alvo do cerco é uma ilha, par da ponte não conecta na região
      $("recorde-atual").innerHTML = jogo.erroInicial;
      jogo = null;
      document.body.classList.remove("jogo-ativo");
      mostrarTela("config");
      return;
    }
    // no Cerco os vizinhos valem de qualquer UF — nada some do mapa
    aplicarRegiao(jogoModo === "cerco" ? null : jogo.cfg.uf || null);
    enquadrarUniverso(jogo);
    ajustarMarcas();

    CONHECIMENTO.novaPartida();
    dicasUsadas = 0;
    ultimoResultado = null;
    $("btn-seguinte").hidden = true;
    // a sugestão de "próximo passo" vale para a partida que começa agora
    // (vinda de um preset); uma partida iniciada à mão não tem sugestão
    if (seguinteSugerido && seguinteSugerido.paraProxima) seguinteSugerido.paraProxima = false;
    else seguinteSugerido = null;
    document.querySelectorAll(".anuncio[data-slot='resultado']").forEach(function (a) { a.hidden = true; });
    var info = INFO_MODOS[diarioAtual ? "diario" : jogoModo];
    $("jogo-titulo").textContent = info.nome;
    if (!refazendoDiario) {
      SITE.rastrear("partida_iniciada", { modo: diarioAtual ? "diario" : jogoModo, regiao: jogo.cfg.uf || "BR" });
    }
    // o resumo da configuração dispensa o nome do modo, que já está no título
    var sub = jogoRotulo;
    if (sub.indexOf(info.nome) === 0) {
      sub = sub.slice(info.nome.length).replace(/^\s*[:·]\s*/, "");
    }
    $("jogo-sub").textContent = sub;
    mostrarTela("jogo");
    // em telas pequenas o CSS usa esta classe para subir o mapa para o topo
    // e reordenar o painel como um app (o campo de palpite vem primeiro)
    document.body.classList.add("jogo-ativo");
    $("fim-jogo").hidden = true;
    $("fim-acoes").hidden = true;
    $("feedback").textContent = "";
    $("feedback").className = "";
    $("dica-atual").hidden = true;
    $("dica-atual").innerHTML = ""; // as dicas se acumulam dentro da partida, não entre partidas
    $("lista-jogo").innerHTML = "";
    $("input-palpite").value = "";
    $("input-palpite").disabled = false;
    $("btn-palpitar").disabled = false;
    // o estudo não tem partida para encerrar (nem barra de progresso) — o
    // campo de texto vira uma busca
    $("btn-encerrar").hidden = jogoModo === "estudo";
    $("barra-progresso").parentElement.hidden = jogoModo === "estudo";
    $("input-palpite").placeholder = jogoModo === "estudo"
      ? "Busque um município… (ex.: Sorocaba ou Bom Jesus, RS)"
      : jogoModo === "maratona" && jogo.cfg.prefixo
      ? "Digite as 3 primeiras letras… (ex.: ita ou ita mg)"
      : jogoModo === "maratona" && jogo.cfg.palavra
      ? "Digite uma palavra… (ex.: são ou rita sp)"
      : "Digite uma cidade";

    // o modo de clique esconde o campo de texto (a resposta é no mapa) e
    // todos os pontos de cidade — nada pode entregar as posições; o Maior ou
    // menor? também dispensa o teclado (a resposta é um toque nas cartas)
    $("linha-palpite").hidden = jogoModo === "clique" || jogoModo === "maiormenor";
    svg.classList.toggle("modo-clique", jogoModo === "clique");
    $("alvo-clique").hidden = jogoModo !== "clique";
    $("comparar").hidden = jogoModo !== "maiormenor";

    var TEM_DICA = { faixas: 1, topn: 1, ondestou: 1, maratona: 1, caminho: 1, cerco: 1, mancha: 1, ponte: 1 };
    $("btn-dica").hidden = !TEM_DICA[jogoModo];
    atualizarBotaoDica();
    $("btn-zerar-maratona").hidden = jogoModo !== "maratona";
    $("recentes-maratona").hidden = jogoModo !== "maratona";
    if (jogoModo === "maratona") renderUltimosMaratona();
    prepararTermosMaratona();
    $("btn-encerrar").textContent =
      jogoModo === "maratona" ? "Pausar (o progresso fica salvo)" :
      jogoModo === "ondestou" ? "Desistir / revelar o município" :
      jogoModo === "clique" ? "Encerrar a partida" :
      jogoModo === "caminho" ? "Desistir / revelar o caminho mínimo" :
      jogoModo === "ponte" ? "Desistir / revelar uma ligação mínima" :
      jogoModo === "cerco" ? "Encerrar / revelar os vizinhos" :
      jogoModo === "mancha" ? "Encerrar a mancha" :
      jogoModo === "maiormenor" ? "Encerrar a partida" :
      "Encerrar / revelar respostas";

    if (jogoModo === "maiormenor") {
      mostrarRodadaComparar();
    } else if (jogoModo === "faixas") {
      desenharFaixas(jogo);
      montarListaFaixas(jogo);
    } else if (jogoModo === "topn") {
      montarListaTopN(jogo);
    } else if (jogoModo === "maratona") {
      maratonaIniciadaEm = new Date().toISOString();
      // repinta o que já foi achado em sessões anteriores (sem rótulos: podem
      // ser milhares de cidades)
      jogo.universo.forEach(function (m) {
        if (jogo.achados.has(m.idx)) pintarPonto(m, "achada");
      });
      montarListaMaratona(jogo);
    } else if (jogoModo === "estudo") {
      // tudo revelado de cara: cada ponto ganha cor de população, tooltip e
      // clique (e a forma do território, com o botão Formas ligado)
      estudoSel = null;
      jogo.universo.forEach(function (m) { pintarPonto(m, "achada"); });
      montarListaEstudo(jogo);
    } else if (jogoModo === "clique") {
      mostrarAlvoClique();
    } else if (jogoModo === "caminho") {
      // origem em azul (é onde você está); destino em vermelho (aonde chegar)
      pintarPonto(jogo.origem, "centro-palpite");
      rotularMun(jogo.origem, "centro-palpite");
      pontos[jogo.destino.idx].setAttribute("class", "cidade faltante");
      sincronizarForma(jogo.destino);
      rotularMun(jogo.destino, "faltante");
    } else if (jogoModo === "cerco") {
      pintarPonto(jogo.alvo, "centro-palpite");
      rotularMun(jogo.alvo, "centro-palpite");
    } else if (jogoModo === "ponte") {
      [jogo.a, jogo.b].forEach(function (m) {
        pintarPonto(m, "centro-palpite");
        rotularMun(m, "centro-palpite");
      });
    }
    atualizarMissao();
    atualizarLegenda();
    limiteSeg = jogo.cfg.tempoMin ? jogo.cfg.tempoMin * 60 : null;
    inicioMs = Date.now() - tempoPrevio * 1000;
    atualizarPlacar();

    clearInterval(timerInt);
    if (jogoModo !== "estudo") timerInt = setInterval(tique, 1000);
    if (jogoModo !== "clique" && jogoModo !== "maiormenor") $("input-palpite").focus();
  }

  // o que cada dica do Onde estou?/Desafio do dia revela, na ordem
  var DICAS_ONDE = ["o estado", "o porte e a distância da capital", "as iniciais do nome"];
  function atualizarBotaoDica() {
    var btn = $("btn-dica");
    if (jogoModo === "maratona") {
      var emGrupo = jogo.cfg.palavra || jogo.cfg.prefixo;
      btn.textContent = emGrupo ? "Dica (grátis) · inicial e quantidade" : "Dica (grátis) · o maior que falta";
      btn.title = emGrupo ? "Mostra a inicial e quantas cidades novas " + (jogo.cfg.prefixo ? "o próximo prefixo" : "a próxima palavra") +
        " completa, sem revelar a resposta" : "Mostra pistas do maior município que ainda falta";
      btn.disabled = false;
      return;
    }
    // nos modos de divisas as dicas são ilimitadas, mas cada uma tem custo
    if (jogoModo === "caminho" || jogoModo === "ponte" || jogoModo === "mancha") {
      btn.textContent = jogoModo === "caminho" ? "Dica · custa +1 salto"
        : jogoModo === "ponte" ? "Dica · custa +1 município"
        : "Dica · desconta 1 município";
      btn.title = jogoModo === "caminho"
        ? "Pistas do próximo município de um caminho mínimo — cada dica custa +1 salto"
        : jogoModo === "ponte"
        ? "Pistas de um bom próximo elo — cada dica custa +1 município no placar"
        : "Pistas do maior vizinho da mancha — cada dica desconta 1 município do resultado";
      btn.disabled = !jogo || jogo.encerrado;
      return;
    }
    var restantes = Math.max(0, 3 - dicasUsadas);
    if (jogoModo === "ondestou") {
      // o rótulo diz o que a próxima dica revela: o jogador sabe o que compra
      btn.textContent = restantes === 0
        ? "As 3 dicas já foram usadas"
        : "Dica " + (4 - restantes) + " de 3: revelar " + DICAS_ONDE[3 - restantes] + " · custa +1 palpite";
      btn.title = "Cada dica conta como um palpite no resultado";
    } else {
      btn.textContent = restantes === 0
        ? "As 3 dicas já foram usadas"
        : "Dica (" + restantes + " restante" + (restantes === 1 ? "" : "s") + ") · desconta 1 acerto";
      btn.title = "Pistas do maior alvo que falta — cada dica desconta 1 acerto do resultado";
    }
    btn.disabled = restantes === 0 || !jogo || jogo.encerrado;
  }

  function tique() {
    if (jogo && !jogo.encerrado && limiteSeg !== null && tempoDecorrido() >= limiteSeg) {
      fimDeJogo(true, "tempo");
      return;
    }
    // fechar o navegador no meio da maratona não pode perder o relógio (um
    // tique atrasado pela aba em segundo plano não pode pular o salvamento)
    if (jogoModo === "maratona" && jogo && !jogo.encerrado && Date.now() - maratonaSalvaEm >= 30000) {
      salvarProgressoMaratona();
    }
    atualizarPlacar();
  }

  function tempoDecorrido() {
    return inicioMs === null ? 0 : Math.floor((Date.now() - inicioMs) / 1000);
  }

  function atualizarPlacar() {
    if (!jogo) return;
    var linhas = [];
    var pct = jogo.pct();
    var barra = pct;
    var grande = null; // o número da partida e o que ele conta
    if (jogoModo === "dist" && jogo.cfg.metrica === "cidades") {
      grande = [fmtInt(jogo.cobertos.size), "de " + fmtInt(jogo.universo.length) + " cidades cobertas, " + fmtPct(pct)];
      linhas.push("População coberta: <b>" + fmtPop(jogo.popCoberta) + "</b>");
    } else if (jogoModo === "dist" && jogo.cfg.metrica === "area") {
      grande = [fmtArea(jogo.areaCoberta), "de " + fmtArea(jogo.uniArea) + " cobertos, " + fmtPct(pct)];
      linhas.push("Cidades cobertas: <b>" + fmtInt(jogo.cobertos.size) + "</b>");
    } else if ((jogoModo === "dist" || jogoModo === "pop") && jogo.cfg.metrica === "pib") {
      grande = [fmtPib(jogo.pibCoberto), "de " + fmtPib(jogo.uniPib) + " de PIB cobertos, " + fmtPct(pct)];
      linhas.push("Cidades cobertas: <b>" + fmtInt(jogo.cobertos.size) + "</b>");
    } else if (jogoModo === "dist" || jogoModo === "pop") {
      grande = [fmtPop(jogo.popCoberta), "de " + fmtPop(jogo.uniPop) + " de habitantes cobertos, " + fmtPct(pct)];
      linhas.push("Cidades cobertas: <b>" + fmtInt(jogo.cobertos.size) + "</b>");
    } else if (jogoModo === "faixas") {
      grande = [fmtInt(jogo.achadosTotal), "de " + fmtInt(jogo.alvosTotal) + " respostas certas, em " +
        jogo.faixas.length + (jogo.cfg.tipo === "grade" ? " células" : " faixas")];
    } else if (jogoModo === "ondestou") {
      linhas.push("Palpites: <b>" + jogo.palpites.length + "</b>" +
        (jogo.dicasDadas ? " · Dicas: <b>" + jogo.dicasDadas + "</b> (+1 palpite cada)" : ""));
      if (jogo.melhorDist < Infinity) {
        linhas.push("Mais perto que você chegou: <b>" + fmtInt(Math.round(jogo.melhorDist)) + " km</b>");
      }
      // a barra mostra a proximidade do melhor palpite, não uma % de acertos
      barra = jogo.melhorDist === Infinity ? 0 : Math.max(0, 1 - Math.min(jogo.melhorDist, 1500) / 1500);
    } else if (jogoModo === "clique") {
      grande = ["Rodada " + Math.min(jogo.resultados.length + 1, jogo.alvos.length), "de " + jogo.alvos.length];
      if (jogo.resultados.length > 0) {
        linhas.push("Pontuação: <b>" + fmtPct(pct) + "</b> · erro médio <b>" +
          fmtInt(Math.round(jogo.erroMedioKm())) + " km</b>");
      }
      barra = jogo.alvos.length === 0 ? 0 : jogo.resultados.length / jogo.alvos.length;
    } else if (jogoModo === "maratona") {
      grande = [fmtInt(jogo.achados.size), "de " + fmtInt(jogo.alvosTotal) + " municípios, " + fmtPct(pct)];
      linhas.push("População: <b>" + fmtPop(jogo.popAchada) + "</b> de " +
        fmtPop(jogo.uniPop) +
        " (<b>" + fmtPct(jogo.uniPop ? jogo.popAchada / jogo.uniPop : 0) + "</b>)");
      linhas.push("PIB: <b>" + fmtPib(jogo.pibAchado) + "</b> de " +
        fmtPib(jogo.uniPib) +
        " (<b>" + fmtPct(jogo.uniPib ? jogo.pibAchado / jogo.uniPib : 0) + "</b>)");
      linhas.push("Área: <b>" + fmtArea(jogo.areaAchada) + "</b> de " +
        fmtArea(jogo.uniArea) +
        " (<b>" + fmtPct(jogo.uniArea ? jogo.areaAchada / jogo.uniArea : 0) + "</b>)");
      linhas.push("Maiores em sequência: <b>" +
        (maratonaSeq === 0 ? "nenhuma ainda"
          : maratonaSeq >= jogo.alvosTotal ? "todas!"
          : maratonaSeq === 1 ? "a maior da região"
          : "as " + fmtInt(maratonaSeq) + " maiores") + "</b>");
      linhas.push("Nesta sessão: <b>+" + fmtInt(jogo.achadosSessao) + "</b>");
    } else if (jogoModo === "estudo") {
      // no estudo o "placar" é a carteira de identidade da região
      grande = [fmtInt(jogo.universo.length), "municípios para estudar"];
      linhas.push("População: <b>" + fmtPop(jogo.uniPop) + " hab.</b> (Censo 2022)");
      linhas.push("PIB: <b>" + fmtPib(jogo.uniPib) + "</b> (2023)");
      linhas.push("Área: <b>" + fmtArea(jogo.uniArea) + "</b>");
    } else if (jogoModo === "caminho") {
      grande = [fmtInt(jogo.saltos), (jogo.saltos === 1 ? "salto" : "saltos") + ", o mínimo possível é " + jogo.minSaltos];
      if (jogo.dicasDadas) linhas.push("Dicas: <b>" + jogo.dicasDadas + "</b> (+1 salto cada)");
      var restC = jogo.saltosRestantes();
      if (!jogo.venceu && restC !== null) {
        linhas.push("Do município atual ao destino: <b>" + restC +
          (restC === 1 ? " salto" : " saltos") + "</b>");
      }
      // a barra mostra o avanço real: fração do caminho mínimo já vencida
      barra = jogo.venceu ? 1 :
        Math.max(0, 1 - (restC === null ? 1 : restC / jogo.minSaltos));
    } else if (jogoModo === "cerco") {
      grande = [fmtInt(jogo.achadosTotal), "de " + jogo.alvosTotal + " vizinhos"];
    } else if (jogoModo === "mancha") {
      grande = [fmtInt(jogo.mancha.size), (jogo.mancha.size === 1 ? "município" : "municípios") + " na mancha, de " +
        fmtInt(jogo.alvosTotal)];
      linhas.push("População da mancha: <b>" + fmtPop(jogo.popMancha) + "</b>");
    } else if (jogoModo === "ponte") {
      grande = [fmtInt(jogo.usados), (jogo.usados === 1 ? "município usado" : "municípios usados") + ", o mínimo é " + jogo.minMeio];
      if (jogo.dicasDadas) linhas.push("Dicas: <b>" + jogo.dicasDadas + "</b> (+1 município cada)");
      var restP = jogo.saltosRestantes();
      if (!jogo.venceu && restP !== null && restP > 1) {
        linhas.push("O marcado mais perto ainda está a <b>" + restP + " saltos</b> do outro extremo");
      }
      barra = jogo.venceu ? 1 :
        Math.max(0, 1 - (restP === null ? 1 : restP / (jogo.minMeio + 1)));
    } else if (jogoModo === "maiormenor") {
      var feitas = jogo.resultados.length;
      grande = ["Rodada " + Math.min(feitas + 1, jogo.rodadas), "de " + jogo.rodadas];
      if (jogo.cfg.formato === "ordene") {
        if (feitas > 0) linhas.push("Pontuação: <b>" + fmtPct(jogo.somaScore / feitas) + "</b> das rodadas jogadas");
      } else {
        linhas.push("Acertos: <b>" + jogo.acertos + "</b>" +
          (jogo.sequencia >= 2 ? " · <b>" + jogo.sequencia + "</b> seguidos" : ""));
      }
      barra = jogo.rodadas === 0 ? 0 : feitas / jogo.rodadas;
    } else {
      grande = [fmtInt(jogo.achadosTotal), "de " + fmtInt(jogo.alvosTotal) + " cidades, " + fmtPct(pct)];
    }
    if ((jogoModo === "dist" || jogoModo === "pop" || jogoModo === "topn") && jogo.cfg.palpites) {
      linhas.push("Palpites restantes: <b>" + jogo.palpitesRestantes() + "</b> de " + jogo.cfg.palpites);
    }
    if (limiteSeg !== null) {
      var restante = Math.max(0, limiteSeg - tempoDecorrido());
      linhas.push("Tempo restante: <b>" + fmtTempo(restante) + "</b> de " + fmtTempo(limiteSeg));
    } else if (jogoModo !== "estudo") { // estudar não tem relógio
      linhas.push((jogoModo === "maratona" ? "Tempo total: <b>" : "Tempo: <b>") +
        fmtTempo(tempoDecorrido()) + "</b>");
    }
    $("placar-grande").hidden = !grande;
    if (grande) $("placar-grande").innerHTML = "<b>" + grande[0] + "</b> <span>" + grande[1] + "</span>";
    // "Rótulo: valor" vira uma linha de tabela
    $("placar-linhas").innerHTML = linhas.map(function (l) {
      var i = l.indexOf(": <b>");
      return i < 0 ? "<div>" + l + "</div>"
        : "<div><span>" + l.slice(0, i) + "</span><span>" + l.slice(i + 2) + "</span></div>";
    }).join("");
    $("barra-progresso").style.width = (barra * 100).toFixed(1) + "%";
  }

  function feedback(msg, classe) {
    $("feedback").textContent = msg;
    $("feedback").className = classe || "";
  }

  // Nome que não existe: se parece erro de grafia, oferece o nome certo num
  // botão que já faz o palpite. Onde lembrar o nome é o próprio jogo, só
  // vale uma letra errada e uma sugestão, para não virar dica.
  var GRAFIA_TOLERANTE = { dist: 1, pop: 1, ondestou: 1, estudo: 1 };
  function feedbackNaoEncontrado(r) {
    if (r.ufErrada) {
      feedback("Esse município existe, mas não nessa UF.", "erro");
      return;
    }
    var tolerante = !!GRAFIA_TOLERANTE[jogoModo];
    var sugestoes = DADOS.sugerir($("input-palpite").value, {
      // no Cerco os vizinhos valem de qualquer UF
      uf: jogoModo === "cerco" ? null : jogo.cfg.uf,
      estrito: !tolerante,
      limite: tolerante ? 3 : 1,
    });
    if (sugestoes.length === 0) {
      feedback("Não encontrei nenhum município com esse nome.", "erro");
      return;
    }
    feedback("Não encontrei esse nome. Você quis dizer ", "erro");
    sugestoes.forEach(function (s, i) {
      var nome = s.nome + (s.uf ? ", " + s.uf : "");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sugestao";
      btn.textContent = nome;
      // como no OK: não rouba o foco do campo (nem fecha o teclado)
      btn.addEventListener("pointerdown", function (ev) { ev.preventDefault(); });
      btn.addEventListener("click", function () {
        if (!jogo || jogo.encerrado) return;
        $("input-palpite").value = nome;
        palpitar();
        if (jogo && !jogo.encerrado) $("input-palpite").focus();
      });
      if (i > 0) $("feedback").appendChild(document.createTextNode(i === sugestoes.length - 1 ? " ou " : ", "));
      $("feedback").appendChild(btn);
    });
    $("feedback").appendChild(document.createTextNode("?"));
  }

  // ---------------- palpites ----------------
  function palpitar() {
    if (!jogo || jogo.encerrado) return;
    var texto = $("input-palpite").value;
    if (jogoModo === "faixas" || jogoModo === "topn") return palpitarAlvos(texto);
    if (jogoModo === "maratona") return palpitarMaratona(texto);
    if (jogoModo === "estudo") return buscarEstudo(texto);
    if (jogoModo === "ondestou") return palpitarOnde(texto);
    if (jogoModo === "caminho") return palpitarCaminho(texto);
    if (jogoModo === "cerco") return palpitarCerco(texto);
    if (jogoModo === "mancha") return palpitarMancha(texto);
    if (jogoModo === "ponte") return palpitarPonte(texto);
    if (jogoModo === "clique" || jogoModo === "maiormenor") return; // a resposta é um toque

    var res = DADOS.buscar(texto);
    if (res.status === "vazio") return;
    if (res.status === "nao_encontrado") {
      feedbackNaoEncontrado(res);
      return;
    }
    var muns = res.municipios;
    if (jogo.cfg.uf) {
      muns = muns.filter(function (m) { return m.uf === jogo.cfg.uf; });
      if (muns.length === 0) {
        feedback(res.municipios[0].nome + " fica fora da região do jogo (só " +
          NOMES_UF[jogo.cfg.uf] + ").", "erro");
        return;
      }
    }
    if (muns.length > 1 && !jogo.cfg.homonimos) {
      var ufs = muns.map(function (m) { return m.uf; }).join(", ");
      feedback("Há " + muns.length + " municípios com esse nome (" + ufs +
        "). Especifique: " + muns[0].nome + ", UF.", "erro");
      return;
    }
    // com a opção de homônimas ligada, um nome ambíguo entra inteiro:
    // todas as cidades daquele nome, num palpite só
    var r = jogo.palpitar(muns);
    if (r.tipo === "repetido") {
      feedback(muns.length > 1
        ? "Você já usou todas as cidades chamadas " + muns[0].nome + "."
        : "Você já usou " + nomeUF(muns[0]) + ".", "erro");
      return;
    }
    if (r.tipo === "coberto") {
      feedback(nomeUF(r.mun) + " já está dentro de um círculo — cidade coberta não vale como palpite nesta partida.", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo !== "ok") return;

    var j = r.jogada;
    // nos pontos cegos entram só as cidades que viraram círculo (não as
    // homônimas já usadas ou já cobertas, nem um palpite recusado)
    registrarCitadas(j.muns);
    j.circulos.forEach(function (c) {
      elSvg("path", { d: caminhoGeodesico(c.mun.lat, c.mun.lng, c.raioKm), "class": "circulo-cobertura" }, gCirculos);
    });
    j.novos.forEach(function (idx) {
      pintarPonto(DADOS.municipios[idx], "coberta");
    });
    j.circulos.forEach(function (c) {
      pintarPonto(c.mun, "centro-palpite");
      elSvg("text", {
        x: proj.x(c.mun.lng).toFixed(1),
        y: proj.y(c.mun.lat).toFixed(1),
        "class": "rotulo-cidade centro-palpite",
      }, gMarcas).textContent = c.mun.nome;
    });

    var nome = j.muns.length === 1
      ? nomeUF(j.muns[0])
      : j.muns[0].nome + " ×" + j.muns.length + " (" +
        j.muns.map(function (m) { return m.uf; }).join(", ") + ")";
    var ordem = jogo.jogadas.length;
    var porPib = jogo.cfg.metrica === "pib";
    var ganho = porPib
      ? "+" + fmtPib(j.ganhoPib) + " de PIB"
      : "+" + fmtPop(j.ganhoPop) + " hab.";
    var detalhe = jogoModo === "pop" && j.circulos.length === 1
      ? "raio " + Math.round(j.circulos[0].raioKm) + " km · " + ganho + " novos · +" + fmtInt(j.novos.length) + " cidades"
      : jogoModo === "dist" && jogo.cfg.metrica === "area"
      ? "+" + fmtArea(j.ganhoArea) + " · +" + fmtInt(j.novos.length) + " cidades"
      : ganho + " · +" + fmtInt(j.novos.length) + " cidades";
    var item = document.createElement("div");
    item.className = "item-jogada";
    item.innerHTML = "<b>" + ordem + ". " + nome + "</b><br><small>" + detalhe + "</small>";
    $("lista-jogo").prepend(item);

    feedback("✔ " + nome + " — " + detalhe, "ok");
    $("input-palpite").value = "";
    atualizarPlacar();
    if (jogo.encerrado) fimDeJogo(false);
  }

  // Palpites dos modos de alvos nomeados (faixas e Top N), cujos motores
  // fazem a própria busca e devolvem os alvos revelados.
  function palpitarAlvos(texto) {
    var r = jogo.palpitar(texto);
    if (r.tipo === "vazio") return;
    if (r.tipo === "nao_encontrado") {
      feedbackNaoEncontrado(r);
      return;
    }
    if (r.tipo === "fora_regiao") {
      registrarCitadas(r.municipios);
      feedback(r.municipios[0].nome + " fica fora da região do jogo (só " +
        NOMES_UF[jogo.cfg.uf] + ").", "erro");
      return;
    }
    if (r.tipo === "repetido") {
      registrarCitadas([r.mun]);
      feedback("Você já acertou " + nomeUF(r.mun) + ".", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo === "nao_alvo") {
      registrarCitadas(r.municipios);
      var naoAlvo = jogoModo === "topn"
        ? " não está entre as " + jogo.alvosTotal + " maiores."
        : " não está entre as respostas.";
      feedback((r.municipios.length === 1
        ? nomeUF(r.municipios[0]) + naoAlvo
        : "Nenhum dos municípios chamados " + r.municipios[0].nome + naoAlvo) +
        avisoPalpitesRestantes(), "erro");
      atualizarPlacar();
      if (r.semPalpites) { fimDeJogo(true, "palpites"); return; }
      $("input-palpite").select();
      return;
    }
    registrarCitadas(r.revelados.map(function (par) { return par.mun; }));
    r.revelados.forEach(function (par) {
      revelarAlvo(par.mun, par.faixa || null, false, par.rank);
    });
    var nomes = r.revelados.map(function (par) {
      return par.rank !== undefined
        ? par.rank + "º — " + nomeUF(par.mun) + " · " + (jogo.cfg.metrica === "pib"
            ? fmtPib(par.mun.pib) + " de PIB"
            : fmtPop(par.mun.pop) + " hab.")
        : nomeUF(par.mun) + " — " + (jogo.cfg.tipo === "grade" ? "célula " : "faixa ") + par.faixa.rotulo;
    });
    feedback("✔ " + nomes.join(" · ") + avisoPalpitesRestantes(), "ok");
    $("input-palpite").value = "";
    atualizarPlacar();
    if (r.completo) fimDeJogo(false);
    else if (r.semPalpites) fimDeJogo(true, "palpites");
  }

  // Aviso no rodapé do feedback quando a partida tem orçamento de palpites —
  // o jogador precisa saber o custo de cada chute sem olhar para o placar.
  function avisoPalpitesRestantes() {
    if (jogoModo !== "topn" || !jogo.cfg.palpites) return "";
    var r = jogo.palpitesRestantes();
    return r === 0 ? " — acabaram os palpites."
      : " — resta" + (r === 1 ? " 1 palpite." : "m " + r + " palpites.");
  }

  function revelarAlvo(mun, faixa, faltante, rank) {
    if (faltante) {
      pontos[mun.idx].setAttribute("class", "cidade faltante");
      pontos[mun.idx].style.fill = "";
      sincronizarForma(mun);
    } else {
      pintarPonto(mun, "achada");
    }
    elSvg("text", {
      x: proj.x(mun.lng).toFixed(1),
      y: proj.y(mun.lat).toFixed(1),
      "class": "rotulo-cidade" + (faltante ? " faltante" : ""),
    }, gMarcas).textContent = mun.nome;
    if (faixa) {
      if (faixa._elContador) {
        faixa._elContador.textContent = rotuloContador(faixa);
      }
      atualizarItemFaixa(faixa);
      atualizarAreaFaixa(faixa);
      if (!faltante && faixa.achados.size === faixa.alvos.length) {
        if (faixa._elContador) faixa._elContador.classList.add("completa");
      }
    }
    if (rank !== undefined) atualizarChipTopN(rank, mun, faltante);
  }

  function rotuloContador(f) {
    return (f.celula ? f.celula + " " : "") + f.achados.size + "/" + f.alvos.length;
  }

  // A cor da faixa caminha para o tom final conforme os acertos: a área verde
  // fica com opacidade proporcional à fração respondida.
  function atualizarAreaFaixa(f) {
    if (!f._elArea) return;
    var frac = f.alvos.length === 0 ? 0 : f.achados.size / f.alvos.length;
    f._elArea.style.opacity = frac.toFixed(3);
  }

  // ---------------- modo Onde estou? ----------------
  var RUMOS = [
    "ao norte", "a nordeste", "a leste", "a sudeste",
    "ao sul", "a sudoeste", "a oeste", "a noroeste",
  ];
  function nomeDoRumo(graus) {
    return RUMOS[Math.round(graus / 45) % 8];
  }
  function setaDoRumo(graus) {
    return "<svg class='seta-rumo' viewBox='0 0 24 24' aria-hidden='true' style='transform:rotate(" +
      (Math.round(graus / 45) % 8) * 45 + "deg)'><path d='M12 21V4M5 11l7-7 7 7'/></svg>";
  }

  // O motor do Onde estou? recebe o texto digitado; para refazer um palpite
  // gravado do diário pelo código IBGE, a busca devolve exatamente aquele
  // município ("Nome, UF" nem sempre volta ao mesmo: "Aracatu, BA" cai em
  // Araçatuba, SP).
  function palpitarOndePorMun(mun) {
    var buscar = DADOS.buscar;
    DADOS.buscar = function () { return { status: "ok", municipios: [mun] }; };
    try { return jogo.palpitar(mun.nome); }
    finally { DADOS.buscar = buscar; }
  }

  // munRefeito: palpite gravado do Desafio do dia sendo refeito
  function palpitarOnde(texto, munRefeito) {
    var r = munRefeito ? palpitarOndePorMun(munRefeito) : jogo.palpitar(texto);
    if (r.tipo === "vazio") return;
    if (r.tipo === "nao_encontrado") {
      feedbackNaoEncontrado(r);
      return;
    }
    if (r.tipo === "fora_regiao") {
      registrarCitadas(r.municipios);
      feedback(r.municipios[0].nome + " fica fora da região do jogo (só " +
        NOMES_UF[jogo.cfg.uf] + ").", "erro");
      return;
    }
    if (r.tipo === "ambiguo") {
      var ufs = r.municipios.map(function (m) { return m.uf; }).join(", ");
      feedback("Há " + r.municipios.length + " municípios com esse nome (" + ufs +
        "). Especifique: " + r.municipios[0].nome + ", UF.", "erro");
      return;
    }
    if (r.tipo === "repetido") {
      feedback("Você já chutou " + nomeUF(r.mun) + ".", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo !== "ok") return;

    if (!refazendoDiario) registrarCitadas([r.mun]);
    var km = fmtInt(Math.round(r.distKm)) + " km";
    var item = document.createElement("div");
    item.className = "item-jogada";
    if (r.acertou) {
      pintarPonto(r.mun, "centro-palpite");
      elSvg("text", {
        x: proj.x(r.mun.lng).toFixed(1),
        y: proj.y(r.mun.lat).toFixed(1),
        "class": "rotulo-cidade centro-palpite",
      }, gMarcas).textContent = r.mun.nome;
      item.innerHTML = "<b>" + jogo.palpites.length + ". " + nomeUF(r.mun) + "</b> <small>é aqui!</small>";
      $("lista-jogo").prepend(item);
      $("input-palpite").value = "";
      atualizarPlacar();
      fimDeJogo(false);
      return;
    }
    var p = pontos[r.mun.idx];
    p.setAttribute("class", "cidade achada");
    p.style.fill = corDist(r.distKm);
    sincronizarForma(r.mun);
    elSvg("text", {
      x: proj.x(r.mun.lng).toFixed(1),
      y: proj.y(r.mun.lat).toFixed(1),
      "class": "rotulo-cidade",
    }, gMarcas).textContent = r.mun.nome;
    var direcao = km + " " + nomeDoRumo(r.rumo);
    item.innerHTML = "<b>" + jogo.palpites.length + ". " + nomeUF(r.mun) +
      "</b> <small>" + setaDoRumo(r.rumo) + direcao + "</small>";
    $("lista-jogo").prepend(item);
    $("feedback").className = "direcao";
    $("feedback").innerHTML = "<span class='rosa'>" + setaDoRumo(r.rumo) + "</span><span><b>" + direcao +
      "</b><small>a partir de " + nomeUF(r.mun) + "</small></span>";
    $("input-palpite").value = "";
    atualizarPlacar();
    atualizarMissao(); // a explicação inicial sai depois do primeiro palpite
    salvarDiarioEmAndamento();
  }

  // ---------------- modo Maratona ----------------
  function palpitarMaratona(texto) {
    var r = jogo.palpitar(texto);
    var emGrupo = jogo.cfg.palavra || jogo.cfg.prefixo;
    if (r.tipo === "vazio") return;
    if (r.tipo === "prefixo_curto") {
      feedback("Digite ao menos as 3 primeiras letras do nome do município.", "erro");
      return;
    }
    if (r.tipo === "generico") {
      feedback("“" + r.termo + "” sozinho não vale — ative a opção de considerar conectivos ou junte com outra palavra do nome.", "erro");
      return;
    }
    if (r.tipo === "nao_encontrado") {
      if (jogo.cfg.prefixo && !r.ufErrada) feedback("Nenhum município da região começa com esse prefixo.", "erro");
      else if (jogo.cfg.palavra && !r.ufErrada) feedback("Nenhum município da região tem essa palavra no nome.", "erro");
      else feedbackNaoEncontrado(r);
      return;
    }
    if (r.tipo === "fora_regiao") {
      registrarCitadas(r.municipios);
      feedback(r.municipios[0].nome + " fica fora da região do jogo (só " +
        NOMES_UF[jogo.cfg.uf] + ").", "erro");
      return;
    }
    if (r.tipo === "repetido") {
      if (!emGrupo) registrarCitadas([r.mun]);
      if (r.termoNovo) {
        atualizarTermosMaratona();
        salvarProgressoMaratona();
        feedback("✔ “" + r.termo + "” entrou no seu placar; as cidades desse termo já estavam encontradas.", "ok");
        $("input-palpite").value = "";
        return;
      }
      feedback(emGrupo && r.total > 1
        ? "Você já acendeu todos os " + fmtInt(r.total) + " municípios com “" + r.termo + "”."
        : "Você já citou " + nomeUF(r.mun) + ".", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo !== "ok") return;

    var muns = r.revelados.map(function (par) { return par.mun; });
    // nos pontos cegos só conta o que foi citado pelo nome inteiro: uma
    // palavra ou prefixo que acende 80 cidades não é "lembrar" de cada uma
    registrarCitadas(emGrupo
      ? muns.filter(function (m) { return m.chave === r.termo; })
      : muns);
    r.revelados.forEach(function (par) {
      pintarPonto(par.mun, "achada");
      atualizarContadorMaratona(par.mun);
    });
    destacarRecentes(muns);
    var nomes = muns.slice(0, 3).map(function (m) {
      return nomeUF(m) + (muns.length === 1 ? " · " + fmtPop(m.pop) + " hab. · " + fmtPib(m.pib) : "");
    });
    if (muns.length > 3) nomes.push("+" + fmtInt(muns.length - 3));
    feedback((emGrupo && muns.length > 1
      ? "✔ “" + r.termo + "”: " + fmtInt(muns.length) + " municípios · "
      : "✔ ") + nomes.join(" · "), "ok");
    // painel do canto: um item por palpite (uma palavra vale por vários)
    maratonaUltimos.unshift(emGrupo && muns.length > 1
      ? { t: "“" + r.termo + "” → " + fmtInt(muns.length) + " municípios", ids: muns.slice(0, 400).map(function (m) { return m.id; }) }
      : { t: nomeUF(muns[0]), ids: [muns[0].id] });
    if (maratonaUltimos.length > MAX_ULTIMOS) maratonaUltimos.length = MAX_ULTIMOS;
    renderUltimosMaratona();
    atualizarTermosMaratona();
    $("input-palpite").value = "";
    salvarProgressoMaratona();
    atualizarPlacar();
    atualizarRecordeUI(); // o banner de progresso salvo acompanha em tempo real
    if (r.completo) fimSessaoMaratona(true);
  }

  // Na maratona só o último acerto fica aceso: a classe "recente" (ponto e
  // forma) e um rótulo com o nome migram a cada palpite certo, mostrando na
  // hora onde fica a cidade que acabou de ser digitada.
  function destacarRecentes(muns) {
    recentes.forEach(function (idx) {
      pontos[idx].classList.remove("recente");
      if (formas[idx]) formas[idx].classList.remove("recente");
    });
    rotulosRecentes.forEach(function (el) { el.remove(); });
    recentes = [];
    rotulosRecentes = [];
    muns.forEach(function (m, i) {
      recentes.push(m.idx);
      pontos[m.idx].classList.add("recente");
      if (formas[m.idx]) {
        formas[m.idx].classList.add("recente");
        gMalha.appendChild(formas[m.idx]); // por cima dos vizinhos
      }
      // uma palavra pode acender dezenas de cidades: rótulo só nas maiores
      // (a lista vem em ordem de população), senão o mapa vira um borrão
      if (i >= 12) return;
      var rot = elSvg("text", {
        x: proj.x(m.lng).toFixed(1),
        y: proj.y(m.lat).toFixed(1),
        "class": "rotulo-cidade recente",
      }, gMarcas);
      rot.textContent = m.nome;
      rotulosRecentes.push(rot);
    });
  }

  // A mesma maratona pode estar aberta em duas abas: o salvamento soma ao
  // que já está gravado (nunca troca os achados da outra aba pelos desta)
  // e só grava quando algo mudou.
  var maratonaSalvaEm = 0; // Date.now() do último salvamento
  var maratonaIniciadaEm = ""; // ISO do início desta partida
  // a maratona em jogo foi zerada (em outra aba, ou por sincronização) depois
  // que esta partida começou: acaba aqui sem gravar de volta o progresso antigo
  function maratonaZeradaFora() {
    if (jogoModo !== "maratona" || !jogo || jogo.encerrado) return false;
    var z = lerMaratonas()[MARATONA_ZERADOS];
    var em = z && typeof z === "object" ? z[chaveMaratona(jogo.cfg.uf, jogo.cfg.palavra, jogo.cfg.prefixo)] : null;
    if (typeof em !== "string" || em <= maratonaIniciadaEm) return false;
    jogo.encerrado = true;
    maratonaUltimos = [];
    voltarParaConfig();
    return true;
  }
  function salvarProgressoMaratona() {
    if (jogoModo !== "maratona" || !jogo) return;
    if (maratonaZeradaFora()) return;
    maratonaSalvaEm = Date.now();
    var chave = chaveMaratona(jogo.cfg.uf, jogo.cfg.palavra, jogo.cfg.prefixo);
    var salvo = carregarMaratona(chave);
    var ids = jogo.idsAchados();
    var termos = Array.from(jogo.termosAchados);
    var tempoSeg = tempoDecorrido();
    if (salvo) {
      var temId = new Set(ids);
      (Array.isArray(salvo.ids) ? salvo.ids : []).forEach(function (id) {
        if (!temId.has(id)) { temId.add(id); ids.push(id); }
      });
      var temTermo = new Set(termos);
      MODOS.JogoMaratona.termosSalvos(salvo).forEach(function (t) {
        if (typeof t === "string" && !temTermo.has(t)) { temTermo.add(t); termos.push(t); }
      });
      tempoSeg = Math.max(tempoSeg, salvo.tempoSeg || 0);
    }
    var novo = {
      ids: ids,
      tempoSeg: tempoSeg,
      ultimos: maratonaUltimos,
      termos: termos,
      historicoTermosParcial: !!jogo.cfg.historicoTermosParcial,
    };
    if (salvo && JSON.stringify(salvo) === JSON.stringify(novo)) return;
    salvarMaratona(chave, novo);
  }
  // fechar ou esconder a aba no meio da maratona: salva na hora
  function salvarMaratonaAoSair() {
    if (jogoModo === "maratona" && jogo && !jogo.encerrado) salvarProgressoMaratona();
  }
  window.addEventListener("pagehide", salvarMaratonaAoSair);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") salvarMaratonaAoSair();
  });
  // a outra aba avançou a mesma maratona: os achados dela entram aqui
  window.addEventListener("storage", function (ev) {
    if (ev.key !== LS_MARATONA || jogoModo !== "maratona" || !jogo || jogo.encerrado) return;
    if (maratonaZeradaFora()) return;
    var salvo = carregarMaratona(chaveMaratona(jogo.cfg.uf, jogo.cfg.palavra, jogo.cfg.prefixo));
    if (!salvo) return;
    if (jogo.absorverTermos(MODOS.JogoMaratona.termosSalvos(salvo))) atualizarTermosMaratona();
    var novos = jogo.absorver(Array.isArray(salvo.ids) ? salvo.ids : []);
    if (novos.length === 0) return;
    novos.forEach(function (m) {
      pintarPonto(m, "achada");
      atualizarContadorMaratona(m);
    });
    feedback(fmtInt(novos.length) + " município(s) que você citou em outra aba entraram aqui.", "ok");
    atualizarTermosMaratona();
    atualizarPlacar();
    if (jogo.encerrado) fimSessaoMaratona(true);
  });

  // Painel no canto do mapa com os últimos palpites certos (persistido com
  // o progresso). Clicar num item acende de novo no mapa o que ele revelou.
  var MAX_ULTIMOS = 8;
  var maratonaUltimos = []; // [{t: rótulo, ids: [códigos IBGE]}], mais novo primeiro
  var porId = null;         // código IBGE -> município
  function renderUltimosMaratona() {
    var ol = $("recentes-maratona").querySelector("ol");
    ol.innerHTML = "";
    if (maratonaUltimos.length === 0) {
      ol.innerHTML = "<li class='vazio'>nenhum ainda</li>";
      return;
    }
    // cada item é um botão: alcançável pelo teclado (Tab + Enter/Espaço)
    maratonaUltimos.forEach(function (u, i) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = u.t;
      btn.dataset.i = i;
      btn.title = "Clique: mostra no mapa";
      li.appendChild(btn);
      ol.appendChild(li);
    });
  }
  $("recentes-maratona").addEventListener("click", function (ev) {
    var li = ev.target.closest("button[data-i]");
    if (!li || !jogo || jogoModo !== "maratona") return;
    var u = maratonaUltimos[+li.dataset.i];
    if (!u || !u.ids) return;
    if (!porId) {
      porId = {};
      DADOS.municipios.forEach(function (m) { porId[m.id] = m; });
    }
    var muns = u.ids.map(function (id) { return porId[id]; }).filter(Boolean);
    if (muns.length) destacarRecentes(muns);
  });

  // Só agrega posições acertadas. Nenhuma resposta é colocada no DOM.
  function historicoTermosParcial(prog) {
    return !!(prog && (prog.historicoTermosParcial ||
      (prog.ids && prog.ids.length && !Array.isArray(prog.termos))));
  }
  function prepararTermosMaratona() {
    var ativo = jogoModo === "maratona" && (jogo.cfg.palavra || jogo.cfg.prefixo);
    $("maratona-termos").hidden = !ativo;
    if (!ativo) return;
    $("rotulo-jogo-conectivos").hidden = !jogo.cfg.palavra;
    $("maratona-conectivos-nota").hidden = !jogo.cfg.palavra;
    $("jogo-maratona-conectivos").checked = !!jogo.cfg.incluirConectivos;
    $("maratona-placar-titulo").textContent = jogo.cfg.prefixo
      ? "Seu placar de prefixos · 3 letras" : "Seu placar de palavras";
    $("maratona-placar-nota").textContent = "Posições fixas pelo total de cidades da região. Contam " +
      (jogo.cfg.prefixo ? "os prefixos de exatamente 3 letras digitados." : "as palavras digitadas individualmente.");
    atualizarTermosMaratona();
  }
  function atualizarTermosMaratona() {
    if (jogoModo !== "maratona" || (!jogo.cfg.palavra && !jogo.cfg.prefixo)) return;
    // A dica anterior pode não ser a melhor jogada depois de um acerto.
    $("dica-atual").hidden = true;
    $("dica-atual").innerHTML = "";
    var p = jogo.placarTermos();
    var prefixo = jogo.cfg.prefixo;
    var linhas = ["<div class='linha-porte'><span>" + (prefixo ? "Prefixo nº 1" : "Palavra nº 1") +
      "</span><b" + (p.primeira ? " class='completo'" : "") + ">" + (p.primeira ? "✓ Acertou" : "Ainda falta") + "</b></div>"];
    p.faixas.forEach(function (f) {
      linhas.push("<div class='linha-porte'><span>" + (prefixo ? "Entre os " : "Entre as ") + f.total +
        (prefixo ? " primeiros" : " primeiras") + "</span><b" + (f.acertados === f.total ? " class='completo'" : "") +
        ">" + f.acertados + " de " + f.total + "</b></div>");
    });
    linhas.push("<div class='linha-porte'><span>Em sequência desde o nº 1</span><b>" + fmtInt(p.seguidas) + "</b></div>");
    linhas.push("<div class='linha-porte'><span>" + (prefixo ? "Prefixos acertados" : "Palavras acertadas") +
      "</span><b>" + fmtInt(p.acertados) + " de " + fmtInt(p.total) + "</b></div>");
    $("maratona-placar-linhas").innerHTML = linhas.join("");
    $("maratona-historico-parcial").hidden = !jogo.cfg.historicoTermosParcial;
  }
  function salvarOpcaoConectivos(incluir) {
    $("cfg-maratona-conectivos").checked = incluir;
    try { localStorage.setItem(LS_MARATONA_CONECTIVOS, incluir ? "1" : "0"); } catch (e) {}
  }
  $("cfg-maratona-conectivos").addEventListener("change", function () {
    salvarOpcaoConectivos(this.checked);
  });
  $("jogo-maratona-conectivos").addEventListener("change", function () {
    if (!jogo || jogoModo !== "maratona" || !jogo.cfg.palavra) return;
    salvarOpcaoConectivos(this.checked);
    jogo.cfg.incluirConectivos = this.checked;
    atualizarTermosMaratona();
  });

  // Lista lateral da maratona: a emenda a partir do topo do ranking, os
  // contadores por porte (sempre) e os por UF (no Brasil inteiro). Cada UF
  // mostra também quantas das 10 maiores cidades já saíram (★), e clicar na
  // linha abre a posição da maior que falta — pista sem revelar o nome (para
  // isso existe o botão Dica).
  function contadorHtml(id, c) {
    return "<b id='" + id + "'" + (c.achados === c.total ? " class='completo'" : "") + ">" +
      c.achados + "/" + c.total + "</b>";
  }

  function montarListaMaratona(jogo) {
    var alvo = $("lista-jogo");
    alvo.innerHTML = "";
    maratonaContadores = {};
    maratonaTop = {};
    maratonaSeq = jogo.topoSeguido(0);
    maratonaDetalheUF = null;

    // uma passada só pelo universo (ordenado por população): portes, totais
    // por UF e as 10 maiores de cada UF
    var portes = FAIXAS_POP.map(function (fx) {
      return { min: fx.min, rotulo: fx.rotulo, total: 0, achados: 0 };
    });
    var porUF = {};
    jogo.universo.forEach(function (m) {
      for (var i = 0; i < portes.length; i++) {
        if (m.pop >= portes[i].min) {
          portes[i].total++;
          if (jogo.achados.has(m.idx)) portes[i].achados++;
          break;
        }
      }
      var c = porUF[m.uf];
      if (!c) {
        c = porUF[m.uf] = { total: 0, achados: 0 };
        maratonaTop[m.uf] = { idxs: new Set(), total: 0, achados: 0 };
      }
      c.total++;
      if (jogo.achados.has(m.idx)) c.achados++;
      var t = maratonaTop[m.uf];
      if (t.total < 10) {
        t.total++;
        t.idxs.add(m.idx);
        if (jogo.achados.has(m.idx)) t.achados++;
      }
    });

    var itemPorte = document.createElement("div");
    itemPorte.className = "item-faixa";
    var linhasPorte = portes.map(function (p, i) {
      if (p.total === 0) return "";
      maratonaContadores["porte" + i] = p;
      return "<div class='linha-porte com-barra' style='--parte:" + (p.achados / p.total).toFixed(3) + "'><span>" +
        p.rotulo + "</span>" + contadorHtml("mar-cont-porte" + i, p) + "</div>";
    });
    // jogando uma UF só, a linha das 10 maiores do estado entra aqui em cima
    if (jogo.cfg.uf) {
      var tUF = maratonaTop[jogo.cfg.uf];
      if (tUF) {
        linhasPorte.unshift("<div class='linha-porte linha-uf' data-uf='" + jogo.cfg.uf +
          "' title='Clique: pista da maior cidade que falta'><span>As " + tUF.total +
          " maiores do estado</span>" + contadorHtml("mar-top-" + jogo.cfg.uf, tUF) + "</div>");
      }
    }
    // e acima de tudo a emenda do topo: não só "15/15 acima de 1 mi", mas
    // até onde o ranking está inteiro ("você acertou as 37 maiores")
    linhasPorte.unshift("<div class='linha-porte linha-uf linha-topo'" +
      " title='Clique: pista da maior que ainda falta'><span>Acertou</span>" +
      "<b id='mar-topo'" + (maratonaSeq >= jogo.alvosTotal ? " class='completo'" : "") + ">" +
      textoTopoSeguido() + "</b></div>");
    itemPorte.innerHTML = "<div class='titulo-faixa'><span>Progresso por porte</span></div>" +
      "<div class='portes'>" + linhasPorte.join("") + "</div>";
    itemPorte.addEventListener("click", cliqueLinhaUF);
    alvo.appendChild(itemPorte);

    if (jogo.cfg.uf) return;

    var itemUF = document.createElement("div");
    itemUF.className = "item-faixa";
    var linhasUF = Object.keys(porUF).sort().map(function (uf) {
      var c = porUF[uf];
      maratonaContadores[uf] = c;
      var t = maratonaTop[uf];
      return "<div class='linha-porte linha-uf' data-uf='" + uf +
        "' title='Clique: pista da maior cidade que falta'><span>" + uf + "</span>" +
        "<span class='top-uf" + (t.achados === t.total ? " completo" : "") +
        "' id='mar-top-" + uf + "'>★" + t.achados + "/" + t.total + "</span>" +
        contadorHtml("mar-cont-" + uf, c) + "</div>";
    });
    itemUF.innerHTML = "<div class='titulo-faixa'><span>Progresso por UF</span>" +
      "<span>★ = 10 maiores</span></div><div class='portes portes-mar'>" +
      linhasUF.join("") + "</div>";
    itemUF.addEventListener("click", cliqueLinhaUF);
    alvo.appendChild(itemUF);
  }

  // "as 37 maiores": quantas cabeças do ranking da região saíram em fila,
  // sem buraco nenhum — o número para de subir na primeira que falta.
  function textoTopoSeguido() {
    if (maratonaSeq >= jogo.alvosTotal) return "todas!";
    if (maratonaSeq === 0) return "—";
    if (maratonaSeq === 1) return "a maior";
    return "as " + fmtInt(maratonaSeq) + " maiores";
  }

  // Pista da primeira que quebra a emenda (posição e porte, nunca o nome).
  function textoDetalheTopo() {
    var onde = jogo.cfg.uf ? "do estado" : "do país";
    var m = jogo.universo[maratonaSeq];
    if (!m) return "✓ Todos os municípios da região!";
    if (maratonaSeq === 0) {
      return "A emenda começa na <b>1ª</b> " + onde + " · " + fmtPop(m.pop) + " hab.";
    }
    return "Você emendou as <b>" + fmtInt(maratonaSeq) + "</b> maiores " + onde +
      ". A próxima é a <b>" + fmtInt(maratonaSeq + 1) + "ª</b> · " + fmtPop(m.pop) + " hab.";
  }

  // Posição (no ranking do estado) da maior cidade que ainda falta.
  function textoDetalheUF(uf) {
    var pos = 0;
    for (var i = 0; i < jogo.universo.length; i++) {
      var m = jogo.universo[i];
      if (m.uf !== uf) continue;
      pos++;
      if (!jogo.achados.has(m.idx)) {
        return "Maior que falta: a <b>" + pos + "ª</b> do estado · " + fmtPop(m.pop) + " hab.";
      }
    }
    return "✓ Todos os municípios do estado!";
  }

  function fecharDetalheUF() {
    var det = document.getElementById("mar-det");
    if (det) det.remove();
    maratonaDetalheUF = null;
  }

  function cliqueLinhaUF(ev) {
    var linha = ev.target.closest(".linha-uf");
    if (!linha || !jogo) return;
    // a linha da emenda do topo não é de UF nenhuma: guarda-se como "topo"
    var uf = linha.classList.contains("linha-topo") ? "topo" : linha.dataset.uf;
    var estavaAberto = maratonaDetalheUF;
    fecharDetalheUF();
    if (estavaAberto === uf) return; // segundo clique na mesma UF só fecha
    var det = document.createElement("div");
    det.className = "detalhe-uf";
    det.id = "mar-det";
    det.innerHTML = uf === "topo" ? textoDetalheTopo() : textoDetalheUF(uf);
    linha.insertAdjacentElement("afterend", det);
    maratonaDetalheUF = uf;
  }

  function bumpContadorMaratona(chave) {
    var c = maratonaContadores[chave];
    if (!c) return;
    c.achados++;
    var el = document.getElementById("mar-cont-" + chave);
    if (el) {
      el.textContent = c.achados + "/" + c.total;
      el.classList.toggle("completo", c.achados === c.total);
      el.parentElement.style.setProperty("--parte", (c.achados / c.total).toFixed(3));
    }
  }

  function atualizarContadorMaratona(mun) {
    if (!maratonaContadores) return;
    for (var i = 0; i < FAIXAS_POP.length; i++) {
      if (mun.pop >= FAIXAS_POP[i].min) { bumpContadorMaratona("porte" + i); break; }
    }
    if (!jogo.cfg.uf) bumpContadorMaratona(mun.uf);
    var t = maratonaTop && maratonaTop[mun.uf];
    if (t && t.idxs.has(mun.idx)) {
      t.achados++;
      var el = document.getElementById("mar-top-" + mun.uf);
      if (el) {
        el.textContent = (jogo.cfg.uf ? "" : "★") + t.achados + "/" + t.total;
        el.classList.toggle("completo", t.achados === t.total);
      }
    }
    atualizarTopoSeguido();
    // a pista aberta acompanha os acertos da própria UF
    if (maratonaDetalheUF === mun.uf) {
      var det = document.getElementById("mar-det");
      if (det) det.innerHTML = textoDetalheUF(mun.uf);
    }
  }

  // A emenda só anda quando cai a cidade que a estava travando — daí a conta
  // retomar do ponto anterior em vez de varrer o ranking inteiro a cada acerto.
  function atualizarTopoSeguido() {
    var antes = maratonaSeq;
    maratonaSeq = jogo.topoSeguido(maratonaSeq);
    if (maratonaSeq === antes) return;
    var el = document.getElementById("mar-topo");
    if (el) {
      el.textContent = textoTopoSeguido();
      el.classList.toggle("completo", maratonaSeq >= jogo.alvosTotal);
    }
    if (maratonaDetalheUF === "topo") {
      var det = document.getElementById("mar-det");
      if (det) det.innerHTML = textoDetalheTopo();
    }
  }

  function fimSessaoMaratona(completou) {
    $("btn-compartilhar").hidden = true;
    clearInterval(timerInt);
    salvarProgressoMaratona();
    jogo.encerrado = true;
    atualizarPlacar();
    $("input-palpite").disabled = true;
    $("btn-palpitar").disabled = true;
    $("btn-encerrar").hidden = true;
    $("btn-dica").hidden = true;
    $("fim-acoes").hidden = false;
    $("btn-jogar-novo").hidden = completou; // maratona completa não tem "de novo"
    $("btn-jogar-novo").textContent = "Continuar maratona";
    var el = $("fim-jogo");
    el.hidden = false;
    el.className = completou ? "recorde" : "";
    var conta = window.CONTA ? CONTA.estado() : { disponivel: false };
    var ondeSalvo = !conta.disponivel ? ""
      : conta.ligado ? " Enviando para a sua conta Google."
      : " Só neste aparelho — <a href='#' id='link-conta-pausa'>entre com Google</a> para continuar em outro.";
    el.innerHTML = completou
      ? "<b>MARATONA COMPLETA!</b> Você citou todos os " + fmtInt(jogo.alvosTotal) +
        " municípios da região em " + fmtTempo(tempoDecorrido()) + ". Lenda."
      : "<b>Sessão pausada.</b> Progresso salvo: <b>" + fmtInt(jogo.achados.size) +
        "</b> de " + fmtInt(jogo.alvosTotal) + " (<b>" + fmtPct(jogo.pct()) + "</b>)" +
        " — <b>+" + fmtInt(jogo.achadosSessao) + "</b> nesta sessão." +
        (maratonaSeq > 0 ? " Ranking em dia até a <b>" + fmtInt(maratonaSeq) + "ª</b> maior." : "") +
        " Volte quando quiser." + ondeSalvo;
    var linkPausa = $("link-conta-pausa");
    if (linkPausa) linkPausa.addEventListener("click", function (ev) { ev.preventDefault(); abrirRecordes(); });
    // pausar é um clique: dá para renovar o token e enviar agora
    if (conta.ligado) CONTA.sincronizarNoGesto("saida", 8000);
    atualizarRecordeUI();
  }

  // ---------------- modo Estudo ----------------
  var estudoSel = null;        // município da ficha aberta
  var estudoCriterio = "pop";  // critério do ranking da lista lateral
  var estudoTopN = 25;         // linhas do ranking à mostra

  // "3º do BR · 1º de SP" (Brasil inteiro) ou "1º de SP" (região = UF)
  function posicaoEstudo(m, criterio) {
    var pos = jogo.posicao(m, criterio) + "º";
    if (jogo.cfg.uf) return pos + " de " + jogo.cfg.uf;
    return pos + " do BR · " + jogo.posicaoNaUF(m, criterio) + "º de " + m.uf;
  }

  function fichaEstudoHtml(m) {
    var linhas = [];
    linhas.push("População: <b>" + fmtInt(m.pop) + " hab.</b> <small>(" +
      posicaoEstudo(m, "pop") + ")</small>");
    linhas.push("PIB 2023: <b>" + fmtPib(m.pib) + "</b> <small>(" +
      posicaoEstudo(m, "pib") + ")</small>" +
      (m.pop > 0 ? " · R$ " + fmtInt(Math.round(m.pib * 1000 / m.pop)) + "/hab." : ""));
    linhas.push("Área: <b>" + fmtArea(m.area) + "</b> <small>(" +
      posicaoEstudo(m, "area") + ")</small>" +
      (m.area > 0 ? " · " + fmtInt(Math.round(m.pop / m.area)) + " hab./km²" : ""));
    var viz = MODOS.vizinhosDe(m);
    linhas.push(viz.length === 0
      ? "Sem divisas registradas (ilha — ou município fora da malha do IBGE)."
      : "Faz divisa com <b>" + viz.length + "</b>: " + viz.map(function (v) {
          return "<a href='#' class='viz-estudo' data-idx='" + v.idx + "'>" + v.nome +
            (v.uf !== m.uf ? " (" + v.uf + ")" : "") + "</a>";
        }).join(", ") + ".");
    return "<b>" + nomeUF(m) + "</b>" + (m.capital ? " <small>· capital</small>" : "") +
      "<div class='ficha-estudo'>" + linhas.map(function (l) {
        return "<div>" + l + "</div>";
      }).join("") + "</div>";
  }

  // Abre a ficha do município (busca, clique no mapa, ranking ou vizinho);
  // voar=true também enquadra o mapa na vizinhança dele.
  function selecionarMunEstudo(m, voar) {
    estudoSel = m;
    destacarRecentes([m]);
    atualizarMissao();
    if (voar) enquadrarLista([m].concat(MODOS.vizinhosDe(m)));
    feedback("", "");
  }

  function buscarEstudo(texto) {
    var res = DADOS.buscar(texto);
    if (res.status === "vazio") return;
    if (res.status === "nao_encontrado") {
      feedbackNaoEncontrado(res);
      return;
    }
    var cand = res.municipios;
    if (jogo.cfg.uf) {
      cand = cand.filter(function (m) { return m.uf === jogo.cfg.uf; });
      if (cand.length === 0) {
        feedback(res.municipios[0].nome + " fica fora da região de estudo (só " +
          NOMES_UF[jogo.cfg.uf] + ").", "erro");
        return;
      }
    }
    if (cand.length > 1) {
      var ufs = cand.map(function (m) { return m.uf; }).join(", ");
      feedback("Há " + cand.length + " municípios com esse nome (" + ufs +
        "). Especifique: " + cand[0].nome + ", UF.", "erro");
      return;
    }
    $("input-palpite").value = "";
    selecionarMunEstudo(cand[0], true);
  }

  function montarListaEstudo(jogo) {
    var alvo = $("lista-jogo");
    alvo.innerHTML = "";
    estudoCriterio = "pop";
    estudoTopN = 25;
    var item = document.createElement("div");
    item.className = "item-faixa";
    item.innerHTML = "<div class='titulo-faixa'><span>Ranking da região</span>" +
      "<span>clique para ver no mapa</span></div>" +
      "<label class='rotulo-rank'>Ordenar por " +
      "<select id='est-criterio'>" +
      "<option value='pop'>população</option>" +
      "<option value='pib'>PIB</option>" +
      "<option value='area'>área</option>" +
      "</select></label>" +
      "<div class='portes' id='est-ranking'></div>" +
      "<button id='est-mais' class='botao-sec' type='button'>+ Mostrar mais</button>";
    alvo.appendChild(item);
    $("est-criterio").addEventListener("change", function () {
      estudoCriterio = this.value;
      estudoTopN = 25;
      renderRankingEstudo();
    });
    $("est-mais").addEventListener("click", function () {
      estudoTopN += 25;
      renderRankingEstudo();
    });
    $("est-ranking").addEventListener("click", function (ev) {
      var linha = ev.target.closest(".linha-rank");
      if (!linha || !jogo) return;
      selecionarMunEstudo(DADOS.municipios[+linha.dataset.idx], true);
    });
    renderRankingEstudo();
  }

  function renderRankingEstudo() {
    if (!jogo || jogoModo !== "estudo") return;
    var ordem = jogo.ordenadoPor(estudoCriterio);
    var n = Math.min(estudoTopN, ordem.length);
    var linhas = [];
    for (var i = 0; i < n; i++) {
      var m = ordem[i];
      var valor = estudoCriterio === "pib" ? fmtPib(m.pib)
        : estudoCriterio === "area" ? fmtArea(m.area)
        : fmtPop(m.pop);
      linhas.push("<div class='linha-porte linha-rank' data-idx='" + m.idx + "'><span>" +
        (i + 1) + ". " + nomeUF(m) + "</span><b>" + valor + "</b></div>");
    }
    $("est-ranking").innerHTML = linhas.join("");
    $("est-mais").hidden = n >= ordem.length;
  }

  // ---------------- modos de divisas (Caminho, Cerco, Mancha, Ponte) ----------------
  function rotularMun(mun, classe) {
    elSvg("text", {
      x: proj.x(mun.lng).toFixed(1),
      y: proj.y(mun.lat).toFixed(1),
      "class": "rotulo-cidade" + (classe ? " " + classe : ""),
    }, gMarcas).textContent = mun.nome;
  }

  // elo entre dois municípios adjacentes citados (a corrente da viagem/ponte)
  function linhaCadeia(a, b) {
    elSvg("line", {
      x1: proj.x(a.lng).toFixed(1), y1: proj.y(a.lat).toFixed(1),
      x2: proj.x(b.lng).toFixed(1), y2: proj.y(b.lat).toFixed(1),
      "class": "linha-cadeia",
    }, gMarcas);
  }

  // traçado de um caminho mínimo (revelado no fim da partida)
  function desenharCaminhoMinimo(caminho, faltante) {
    var d = caminho.map(function (m, i) {
      return (i === 0 ? "M" : "L") + proj.x(m.lng).toFixed(1) + " " + proj.y(m.lat).toFixed(1);
    }).join("");
    elSvg("path", { d: d, "class": "linha-minima" + (faltante ? " faltante" : "") }, gMarcas);
  }

  // caixa de missão (mesmo elemento da pergunta do modo clique)
  function atualizarMissao() {
    var el = $("alvo-clique");
    if (!jogo) return;
    if (jogoModo === "ondestou") {
      // explica o modo até o primeiro palpite; depois o feedback e a lista
      // de palpites dizem tudo
      if (jogo.palpites.length > 0 || jogo.encerrado) { el.hidden = true; return; }
      el.innerHTML = "Um município secreto de <b>" + NOME_POOL[jogo.cfg.minPop] +
        "</b> está escondido" + (jogo.cfg.uf ? " em " + NOMES_UF[jogo.cfg.uf] : " no Brasil") +
        ". Chute <b>qualquer município</b>: cada palpite responde com a distância e a " +
        "direção até ele. Travou? O botão Dica revela pistas (cada uma custa +1 palpite).";
      el.hidden = false;
      return;
    }
    if (!MODOS_COM_VIZINHOS[jogoModo]) return;
    if (jogoModo === "caminho") {
      el.innerHTML = "De <b>" + nomeUF(jogo.origem) + "</b> a <b>" + nomeUF(jogo.destino) +
        "</b>, por divisas.<br>Você está em: <b>" + nomeUF(jogo.atual) + "</b>";
    } else if (jogoModo === "cerco") {
      el.innerHTML = "Nomeie os <b>" + jogo.alvosTotal +
        "</b> municípios que fazem divisa com <b>" + nomeUF(jogo.alvo) + "</b>.";
    } else if (jogoModo === "mancha") {
      el.innerHTML = jogo.mancha.size === 0
        ? "Comece nomeando <b>qualquer</b> município da região."
        : "Sua mancha tem <b>" + fmtInt(jogo.mancha.size) +
          "</b> município" + (jogo.mancha.size === 1 ? "" : "s") +
          " — cresça pelas divisas.";
    } else if (jogoModo === "ponte") {
      el.innerHTML = "Ligue <b>" + nomeUF(jogo.a) + "</b> a <b>" + nomeUF(jogo.b) +
        "</b> — cada palpite precisa fazer divisa com algo já marcado.";
    } else if (jogoModo === "estudo") {
      el.innerHTML = estudoSel
        ? fichaEstudoHtml(estudoSel)
        : "Busque um município pelo nome, toque num ponto do mapa ou use o " +
          "ranking abaixo para abrir a ficha completa dele.";
    }
    el.hidden = false;
  }

  // mensagens de erro comuns aos quatro modos; devolve true se já tratou
  function feedbackDivisas(r) {
    if (r.tipo === "vazio" || r.tipo === "encerrado") return true;
    if (r.tipo === "nao_encontrado") {
      feedbackNaoEncontrado(r);
      return true;
    }
    if (r.tipo === "fora_regiao") {
      registrarCitadas(r.municipios);
      feedback(r.municipios[0].nome + " fica fora da região do jogo (só " +
        NOMES_UF[jogo.cfg.uf] + ").", "erro");
      return true;
    }
    if (r.tipo === "ambiguo") {
      var ufs = r.municipios.map(function (m) { return m.uf; }).join(", ");
      feedback("Há " + r.municipios.length + " municípios com esse nome (" + ufs +
        "). Especifique: " + r.municipios[0].nome + ", UF.", "erro");
      return true;
    }
    return false;
  }

  function palpitarCaminho(texto) {
    var r = jogo.palpitar(texto);
    if (feedbackDivisas(r)) return;
    if (r.tipo === "atual") {
      feedback("Você já está em " + nomeUF(r.mun) + ".", "erro");
      return;
    }
    if (r.tipo === "nao_vizinho") {
      registrarCitadas(r.municipios);
      feedback(r.municipios.length === 1
        ? nomeUF(r.municipios[0]) + " não faz divisa com " + nomeUF(r.atual) + "."
        : "Nenhum município chamado " + r.municipios[0].nome + " faz divisa com " + nomeUF(r.atual) + ".", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo !== "ok") return;
    registrarCitadas([r.mun]);
    linhaCadeia(r.anterior, r.mun);
    pintarPonto(r.mun, r.venceu ? "centro-palpite" : "achada");
    if (!r.venceu) destacarRecentes([r.mun]);
    var rest = jogo.saltosRestantes();
    var item = document.createElement("div");
    item.className = "item-jogada";
    item.innerHTML = "<b>" + jogo.saltos + ". " + nomeUF(r.mun) + "</b><br><small>" +
      (r.venceu ? "chegou!" : "a " + rest + (rest === 1 ? " salto" : " saltos") + " do destino") +
      "</small>";
    $("lista-jogo").prepend(item);
    feedback("✔ " + nomeUF(r.mun) + (r.repetido ? " (de novo)" : "") +
      (r.venceu ? " — você chegou!" : ""), "ok");
    $("input-palpite").value = "";
    atualizarMissao();
    atualizarPlacar();
    if (r.venceu) fimDeJogo(false);
  }

  function palpitarCerco(texto) {
    var r = jogo.palpitar(texto);
    if (feedbackDivisas(r)) return;
    if (r.tipo === "repetido") {
      registrarCitadas([r.mun]);
      feedback("Você já acertou " + nomeUF(r.mun) + ".", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo === "alvo") {
      feedback(jogo.alvo.nome + " é o município cercado — queremos os vizinhos dele.", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo === "nao_alvo") {
      registrarCitadas(r.municipios);
      feedback(r.municipios.length === 1
        ? nomeUF(r.municipios[0]) + " não faz divisa com " + nomeUF(jogo.alvo) + "."
        : "Nenhum município chamado " + r.municipios[0].nome + " faz divisa com " + nomeUF(jogo.alvo) + ".", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo !== "ok") return;
    registrarCitadas(r.revelados.map(function (par) { return par.mun; }));
    r.revelados.forEach(function (par) { revelarAlvo(par.mun, null, false); });
    feedback("✔ " + r.revelados.map(function (par) {
      return nomeUF(par.mun) + " · " + fmtPop(par.mun.pop) + " hab.";
    }).join(" · "), "ok");
    $("input-palpite").value = "";
    atualizarPlacar();
    if (r.completo) fimDeJogo(false);
  }

  function palpitarMancha(texto) {
    var r = jogo.palpitar(texto);
    if (feedbackDivisas(r)) return;
    if (r.tipo === "isolado") {
      feedback(nomeUF(r.mun) + " não faz divisa com nenhum município" +
        (jogo.cfg.uf ? " de " + NOMES_UF[jogo.cfg.uf] : "") +
        " — comece por outro.", "erro");
      return;
    }
    if (r.tipo === "repetido") {
      registrarCitadas([r.mun]);
      feedback(nomeUF(r.mun) + " já faz parte da sua mancha.", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo === "nao_vizinho") {
      registrarCitadas(r.municipios);
      feedback(r.municipios.length === 1
        ? nomeUF(r.municipios[0]) + " não faz divisa com a sua mancha."
        : "Nenhum município chamado " + r.municipios[0].nome + " faz divisa com a sua mancha.", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo !== "ok") return;
    registrarCitadas(r.revelados.map(function (par) { return par.mun; }));
    r.revelados.forEach(function (par) { pintarPonto(par.mun, "achada"); });
    destacarRecentes(r.revelados.map(function (par) { return par.mun; }));
    feedback(r.semente
      ? "Mancha começada em " + nomeUF(r.revelados[0].mun) +
        " — agora só vale quem faz divisa com ela."
      : "✔ " + r.revelados.map(function (par) { return nomeUF(par.mun); }).join(" · ") +
        " — mancha com " + fmtInt(jogo.mancha.size) + " municípios.", "ok");
    $("input-palpite").value = "";
    atualizarMissao();
    atualizarPlacar();
    if (r.completo) fimDeJogo(false);
  }

  function palpitarPonte(texto) {
    var r = jogo.palpitar(texto);
    if (feedbackDivisas(r)) return;
    if (r.tipo === "repetido") {
      registrarCitadas([r.mun]);
      feedback(nomeUF(r.mun) + " já está marcado.", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo === "nao_vizinho") {
      registrarCitadas(r.municipios);
      feedback(r.municipios.length === 1
        ? nomeUF(r.municipios[0]) + " não faz divisa com o que já está marcado."
        : "Nenhum município chamado " + r.municipios[0].nome + " faz divisa com o que já está marcado.", "erro");
      $("input-palpite").select();
      return;
    }
    if (r.tipo !== "ok") return;
    registrarCitadas(r.revelados.map(function (par) { return par.mun; }));
    var aceitos = jogo.aceitos;
    r.revelados.forEach(function (par) {
      pintarPonto(par.mun, "achada");
      rotularMun(par.mun);
      // elo com cada município já marcado que faz divisa com o novo
      MODOS.vizinhosDe(par.mun).forEach(function (v) {
        if (aceitos.has(v.idx) && v.idx !== par.mun.idx) linhaCadeia(par.mun, v);
      });
    });
    feedback("✔ " + r.revelados.map(function (par) { return nomeUF(par.mun); }).join(" · ") +
      (r.venceu ? " — ligou!" : ""), "ok");
    $("input-palpite").value = "";
    atualizarPlacar();
    if (r.venceu) fimDeJogo(false);
  }

  // ---------------- modo Onde fica? (clique no mapa) ----------------
  var TELA_DE_TOQUE = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  function mostrarAlvoClique() {
    var alvo = jogo.alvoAtual();
    if (!alvo) return;
    $("alvo-clique").innerHTML = (TELA_DE_TOQUE
      ? "Toque no mapa onde fica:<br><b>"
      : "Clique no mapa onde fica:<br><b>") + nomeUF(alvo) +
      "</b> <small>· " + fmtPop(alvo.pop) + " hab." +
      (alvo.capital ? " · capital" : "") + "</small>";
  }

  function responderClique(lat, lng) {
    var r = jogo.responder(lat, lng);
    if (!r) return;
    CONHECIMENTO.localizou(r.mun, r.score);
    // marca o clique (X), o lugar certo e a linha entre os dois
    var cx = proj.x(lng), cy = proj.y(lat);
    var vx = proj.x(r.mun.lng), vy = proj.y(r.mun.lat);
    elSvg("line", { x1: cx - 4, y1: cy - 4, x2: cx + 4, y2: cy + 4, "class": "marca-clique" }, gMarcas);
    elSvg("line", { x1: cx - 4, y1: cy + 4, x2: cx + 4, y2: cy - 4, "class": "marca-clique" }, gMarcas);
    elSvg("line", { x1: cx.toFixed(1), y1: cy.toFixed(1), x2: vx.toFixed(1), y2: vy.toFixed(1), "class": "linha-clique" }, gMarcas);
    pintarPonto(r.mun, "achada");
    elSvg("text", {
      x: vx.toFixed(1), y: vy.toFixed(1), "class": "rotulo-cidade",
    }, gMarcas).textContent = r.mun.nome;

    var rodada = jogo.resultados.length;
    var item = document.createElement("div");
    item.className = "item-jogada";
    item.innerHTML = "<b>" + rodada + ". " + nomeUF(r.mun) + "</b><br><small>erro de " +
      fmtInt(Math.round(r.distKm)) + " km · " + fmtPct(r.score) + "</small>";
    $("lista-jogo").prepend(item);
    feedback(r.mun.nome + ": erro de " +
      fmtInt(Math.round(r.distKm)) + " km — rodada vale " + fmtPct(r.score) + ".",
      r.score >= 0.6 ? "ok" : "erro");
    atualizarPlacar();
    if (jogo.encerrado) {
      fimDeJogo(false);
    } else {
      mostrarAlvoClique();
    }
  }

  // ---------------- modo Maior ou menor? (duelo e ordene) ----------------
  // valor formatado de um município na métrica da partida
  function fmtMetrica(m, metrica) {
    var v = MODOS.METRICAS[metrica].valor(m);
    if (metrica === "pop") return fmtPop(v) + " hab.";
    if (metrica === "area") return fmtArea(v);
    if (metrica === "pib") return fmtPib(v);
    if (metrica === "densidade") return fmtInt(Math.round(v)) + " hab./km²";
    if (metrica === "pibpc") return "R$ " + fmtInt(Math.round(v)) + " por hab.";
    if (metrica === "lat") return Math.abs(v).toFixed(1).replace(".", ",") + "°" + (v >= 0 ? "N" : "S");
    return Math.abs(v).toFixed(1).replace(".", ",") + "°O";
  }
  function fmtRazao(r) {
    if (!isFinite(r) || r > 1000) return "muitas vezes maior";
    if (r >= 10) return Math.round(r) + "× maior";
    if (r >= 1.05) return r.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "× maior";
    return "quase empate";
  }
  var ordemEscolhida = []; // idx dos municípios já tocados na rodada do Ordene
  var revelando = false;   // duelo respondido, à espera do "Próxima" (teclas 1/2 não valem)

  function mostrarRodadaComparar() {
    var caixa = $("comparar");
    caixa.hidden = false;
    revelando = false;
    if (!jogo || jogo.encerrado || !jogo.atual) { caixa.hidden = true; return; }
    var metrica = jogo.cfg.metrica;
    var geo = metrica === "lat" || metrica === "lng";
    // a rodada anterior sai do mapa (no Ordene também — senão os rótulos se
    // acumulam); a sede das cidades aparece quando a rodada é respondida
    limparCamadasDeJogo();
    aplicarRegiao(jogo.cfg.uf || null);
    if (jogo.cfg.formato === "ordene") {
      ordemEscolhida = [];
      var itens = jogo.atual.itens;
      caixa.innerHTML = "<div class='comparar-pergunta'>" +
        (metrica === "lat" ? "Toque na ordem, do <b>mais ao sul</b> ao <b>mais ao norte</b>:" :
         metrica === "lng" ? "Toque na ordem, do <b>mais a oeste</b> ao <b>mais a leste</b>:" :
         "Toque na ordem, da <b>menor</b> para a <b>maior</b> " + NOME_METRICA[metrica] + ":") + "</div>" +
        "<div class='ordene-lista'>" + itens.map(function (p) {
          return "<button type='button' class='carta-comp ordene-item' data-idx='" + p.m.idx + "'>" +
            "<span class='ordene-num'></span><b>" + p.m.nome + "</b><small>" + p.m.uf +
            (p.m.capital ? " · capital" : "") + "</small></button>";
        }).join("") + "</div>" +
        "<div class='comparar-acoes'><button type='button' class='botao-sec' id='btn-ordene-desfazer' disabled>↶ Desfazer</button>" +
        "<button type='button' class='botao-pri' id='btn-ordene-confirmar' disabled>Confirmar ordem</button></div>";
      $("btn-ordene-desfazer").addEventListener("click", function () {
        ordemEscolhida.pop();
        atualizarOrdene();
      });
      $("btn-ordene-confirmar").addEventListener("click", responderOrdene);
      return;
    }
    var p = jogo.atual;
    caixa.innerHTML = "<div class='comparar-pergunta'>" + jogo.pergunta + "</div>" +
      "<div class='comparar-cartas'>" +
      ["a", "b"].map(function (lado) {
        var m = p[lado];
        return "<button type='button' class='carta-comp' data-lado='" + lado + "'>" +
          "<b>" + m.nome + "</b><small>" + NOMES_UF[m.uf] + " (" + m.uf + ")" +
          (m.capital ? " · capital" : "") + "</small></button>";
      }).join("") + "</div>" +
      "<div class='comparar-nota'>" + (geo ? "Toque na cidade. " : "Toque na cidade. Tecla 1 ou 2 também vale. ") +
      "Rodada " + (jogo.resultados.length + 1) + " de " + jogo.rodadas + "</div>";
  }

  function atualizarOrdene() {
    var itens = document.querySelectorAll("#comparar .ordene-item");
    itens.forEach(function (el) {
      var pos = ordemEscolhida.indexOf(+el.dataset.idx);
      el.classList.toggle("escolhido", pos >= 0);
      el.querySelector(".ordene-num").textContent = pos >= 0 ? (pos + 1) + "º" : "";
    });
    $("btn-ordene-desfazer").disabled = ordemEscolhida.length === 0;
    $("btn-ordene-confirmar").disabled = ordemEscolhida.length !== jogo.atual.itens.length;
  }

  function responderOrdene() {
    var r = jogo.responder(ordemEscolhida.slice());
    if (!r) return;
    var metrica = jogo.cfg.metrica;
    CONHECIMENTO.comparou(r.itens.map(function (p) { return p.m; }), r.perfeita);
    r.itens.forEach(function (p) { pintarPonto(p.m, "achada"); rotularMun(p.m); });
    var linhas = r.itens.map(function (p, i) {
      var posJogador = r.ordem.indexOf(p) + 1;
      var certo = posJogador === i + 1;
      return "<div class='ordene-rev" + (certo ? " certo" : " errado") + "'><span>" + (i + 1) + "º</span><b>" +
        nomeUF(p.m) + "</b><small>" + fmtMetrica(p.m, metrica) + (certo ? "" : " · você pôs em " + posJogador + "º") + "</small></div>";
    }).join("");
    var caixa = $("comparar");
    caixa.innerHTML = "<div class='comparar-pergunta'>" + (r.perfeita ? "Ordem perfeita!" :
      "Rodada vale <b>" + fmtPct(r.score) + "</b> (pares na ordem certa)") + "</div>" +
      "<div class='ordene-revelado'>" + linhas + "</div>" +
      "<div class='comparar-acoes'><button type='button' class='botao-pri' id='btn-comparar-proxima'>" +
      (jogo.encerrado ? "Ver resultado" : "Próxima rodada ›") + "</button></div>";
    var item = document.createElement("div");
    item.className = "item-jogada";
    item.innerHTML = "<b>" + jogo.resultados.length + ". " + fmtPct(r.score) + "</b><br><small>" +
      r.itens.map(function (p) { return p.m.nome; }).join(" &lt; ") + "</small>";
    $("lista-jogo").prepend(item);
    atualizarPlacar();
    $("btn-comparar-proxima").addEventListener("click", proximaComparar);
    $("btn-comparar-proxima").focus();
  }

  function responderComparar(lado) {
    if (!jogo || jogo.encerrado || !jogo.atual || jogoModo !== "maiormenor") return;
    var r = jogo.responder(lado);
    if (!r) return;
    revelando = true;
    var metrica = jogo.cfg.metrica;
    CONHECIMENTO.comparou([r.a, r.b], r.acertou);
    // revela os dois no mapa
    [r.a, r.b].forEach(function (m) { pintarPonto(m, "achada"); rotularMun(m); });
    var maior = r.maior === "a" ? r.a : r.b;
    var caixa = $("comparar");
    caixa.innerHTML = "<div class='comparar-pergunta'>" +
      (r.acertou ? "✔ Isso! " : "✘ Não: ") + "<b>" + maior.nome + "</b> " +
      (metrica === "lat" ? "fica mais ao norte" : metrica === "lng" ? "fica mais a leste" : "é " + fmtRazao(r.razao)) +
      ".</div>" +
      "<div class='comparar-cartas'>" +
      ["a", "b"].map(function (l) {
        var m = r[l];
        var venceu = r.maior === l;
        return "<div class='carta-comp revelada" + (venceu ? " maior" : " menor") +
          (r.escolha === l ? " escolhida" : "") + "'><b>" + m.nome + "</b><small>" + m.uf +
          "</small><span class='comp-valor'>" + fmtMetrica(m, metrica) + "</span></div>";
      }).join("") + "</div>" +
      "<div class='comparar-acoes'><button type='button' class='botao-pri' id='btn-comparar-proxima'>" +
      (jogo.encerrado ? "Ver resultado" : "Próxima ›") + "</button></div>";
    var item = document.createElement("div");
    item.className = "item-jogada";
    var menor = r.maior === "a" ? r.b : r.a;
    item.innerHTML = "<b>" + jogo.resultados.length + ". " + (r.acertou ? "✔ " : "✘ ") + maior.nome +
      " &gt; " + menor.nome + "</b><br><small>" +
      fmtMetrica(maior, metrica) + " · " + fmtMetrica(menor, metrica) + "</small>";
    $("lista-jogo").prepend(item);
    feedback("", "");
    atualizarPlacar();
    $("btn-comparar-proxima").addEventListener("click", proximaComparar);
    $("btn-comparar-proxima").focus();
  }

  function proximaComparar() {
    if (!jogo) return;
    if (jogo.encerrado) { fimDeJogo(false); return; }
    mostrarRodadaComparar();
  }

  // toque nas cartas (duelo) e nos itens (ordene)
  $("comparar").addEventListener("click", function (ev) {
    var carta = ev.target.closest(".carta-comp");
    if (!carta || !jogo || jogo.encerrado) return;
    if (carta.dataset.lado) { responderComparar(carta.dataset.lado); return; }
    if (carta.dataset.idx !== undefined && jogo.cfg.formato === "ordene" && jogo.atual) {
      var idx = +carta.dataset.idx;
      if (ordemEscolhida.indexOf(idx) >= 0) return;
      ordemEscolhida.push(idx);
      atualizarOrdene();
    }
  });
  document.addEventListener("keydown", function (ev) {
    if (jogoModo !== "maiormenor" || !jogo || jogo.encerrado || $("comparar").hidden) return;
    if (ev.target && /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
    if (revelando) return; // o resultado do duelo está na tela: só o "Próxima" avança
    if (jogo.atual && jogo.cfg.formato !== "ordene") {
      if (ev.key === "1" || ev.key === "ArrowLeft") { ev.preventDefault(); responderComparar("a"); }
      if (ev.key === "2" || ev.key === "ArrowRight") { ev.preventDefault(); responderComparar("b"); }
    }
  });

  // ---------------- dicas ----------------
  // Escreve uma dica na caixa. No Onde estou? as dicas se acumulam (a UF
  // continua valendo depois do porte); nos outros modos só a última fica.
  function mostrarDica(rotulo, html, acumular) {
    var caixa = $("dica-atual");
    if (!acumular) caixa.innerHTML = "";
    var item = document.createElement("div");
    item.className = "dica-item";
    item.innerHTML = "<span class='dica-num'>" + rotulo + "</span><span>" + html + "</span>";
    caixa.appendChild(item);
    caixa.hidden = false;
  }
  function textoDicaOnde(d) {
    if (d.tipo === "uf") {
      return "Fica em <b>" + NOMES_UF[d.valor] + " (" + d.valor + ")</b> — o mapa aproximou o estado.";
    }
    if (d.tipo === "porte") {
      var s = "Tem <b>" + fmtPop(d.pop) + " hab.</b>: é o <b>" + d.rank + "º</b> mais populoso de " + d.uf;
      if (d.capital) return s + " — e é a <b>capital</b>.";
      if (d.capitalNome) {
        return s + ", a <b>" + fmtInt(Math.round(d.distCapitalKm)) + " km</b> " +
          setaDoRumo(d.rumoCapital) + " de <b>" + d.capitalNome + "</b>.";
      }
      return s + ".";
    }
    return "O nome tem " + (d.palavras === 1 ? "<b>1 palavra</b>" : "<b>" + d.palavras + " palavras</b>") +
      " (" + d.letras + " letras): <span class='mascara'>" + d.mascara + "</span>";
  }
  function pedirDica() {
    if (!jogo || jogo.encerrado) return;
    if (jogoModo === "ondestou") {
      var d = jogo.dica();
      if (!d) return;
      dicasUsadas = jogo.dicasDadas;
      if (!refazendoDiario) CONHECIMENTO.dica(jogo.secreto);
      // a dica do estado também aproxima o mapa: a busca fica visual
      if (d.tipo === "uf" && d.municipios.length) enquadrarLista(d.municipios);
      mostrarDica("Dica " + d.etapa + "/3", textoDicaOnde(d), true);
      salvarDiarioEmAndamento();
    } else if (jogoModo === "maratona") {
      var dm = jogo.dica();
      if (!dm) return;
      if (dm.inicial) {
        mostrarDica("Dica", (jogo.cfg.prefixo ? "O próximo prefixo tem 3 letras, começa" : "A próxima palavra começa") +
          " com <b>“" + dm.inicial + "”</b> e completa <b>" + fmtInt(dm.restantes) +
          (dm.restantes === 1 ? " cidade nova" : " cidades novas") + "</b>.");
      } else {
        CONHECIMENTO.dica(dm.mun);
        mostrarDica("Dica", "O maior que falta: começa com <b>«" + dm.mun.nome.charAt(0) +
          "»</b>, fica em <b>" + dm.mun.uf + "</b> e tem <b>" + fmtPop(dm.mun.pop) + " hab.</b>");
      }
    } else if (jogoModo === "caminho" || jogoModo === "ponte" || jogoModo === "mancha") {
      var dv = jogo.dica(); // caminho e ponte já contam o custo no motor
      if (!dv) return;
      CONHECIMENTO.dica(dv.mun);
      dicasUsadas++;        // na mancha o desconto sai daqui no fim da partida
      var custo = jogoModo === "caminho" ? "+1 salto"
        : jogoModo === "ponte" ? "+1 município"
        : "−1 município";
      var quem = jogoModo === "caminho" ? "O próximo passo de um caminho mínimo"
        : jogoModo === "ponte" ? "Um bom próximo elo"
        : "O maior vizinho da sua mancha";
      mostrarDica("Dica (" + custo + ")", quem + ": começa com <b>«" +
        dv.mun.nome.charAt(0) + "»</b>, fica em <b>" + dv.mun.uf + "</b> e tem <b>" +
        fmtPop(dv.mun.pop) + " hab.</b>");
    } else {
      if (dicasUsadas >= 3) return;
      var df = jogo.dica();
      if (!df) return;
      CONHECIMENTO.dica(df.mun);
      dicasUsadas++;
      var onde = df.rank !== undefined
        ? "é o <b>" + df.rank + "º</b> do ranking"
        : jogoModo === "cerco"
        ? "fica em <b>" + df.mun.uf + "</b>"
        : "está na " + (jogo.cfg.tipo === "grade" ? "célula" : "faixa") + " <b>" + df.faixa.rotulo + "</b>";
      var medida = jogoModo === "topn" && jogo.cfg.metrica === "pib"
        ? "<b>" + fmtPib(df.mun.pib) + "</b> de PIB"
        : "<b>" + fmtPop(df.mun.pop) + " hab.</b>";
      mostrarDica("Dica " + dicasUsadas + "/3", "O maior " +
        (jogoModo === "cerco" ? "vizinho" : "alvo") + " que falta começa com <b>«" +
        df.mun.nome.charAt(0) + "»</b>, tem " + medida + " e " + onde + ".");
    }
    atualizarBotaoDica();
    atualizarPlacar();
    $("input-palpite").focus();
  }

  function tituloFim(motivo) {
    if (motivo === "tempo") return "⏰ Tempo esgotado";
    if (motivo === "palpites") return "Acabaram os palpites";
    return "Fim de jogo";
  }

  // motivo: "tempo" (relógio zerado), "palpites" (orçamento gasto) ou nada
  function fimDeJogo(desistiu, motivo) {
    clearInterval(timerInt);
    var tempoSeg = tempoDecorrido();
    if (limiteSeg !== null && tempoSeg > limiteSeg) tempoSeg = limiteSeg;
    var faltantes = null;
    if (jogoModo === "faixas" || jogoModo === "topn" || jogoModo === "cerco") {
      faltantes = jogo.encerrar();
      // alvos que ficaram sem nome: entram no registro do que o jogador
      // ainda não sabe (página de pontos cegos)
      CONHECIMENTO.faltou(faltantes.map(function (par) { return par.mun; }));
      if (desistiu) {
        faltantes.forEach(function (par) {
          revelarAlvo(par.mun, par.faixa || null, true, par.rank);
        });
      }
    } else if (jogoModo === "maiormenor") {
      jogo.encerrado = true;
      $("comparar").hidden = true;
    } else if (jogoModo === "caminho" || jogoModo === "ponte") {
      // revela um caminho mínimo: pontilhado azul quando venceu (compare com
      // o seu), vermelho com os municípios que faltaram quando desistiu
      var minC = jogo.encerrar();
      if (minC) {
        desenharCaminhoMinimo(minC, !jogo.venceu);
        if (!jogo.venceu) {
          minC.forEach(function (m) {
            var p = pontos[m.idx];
            if (!MARCA_FORMA.test(p.getAttribute("class"))) {
              p.setAttribute("class", "cidade faltante");
              sincronizarForma(m);
            }
          });
        }
      }
    } else if (jogoModo === "ondestou") {
      var secreto = jogo.encerrar();
      if (!jogo.venceu) {
        if (!refazendoDiario) CONHECIMENTO.faltou([secreto]);
        pontos[secreto.idx].setAttribute("class", "cidade faltante");
        pontos[secreto.idx].style.fill = "";
        sincronizarForma(secreto);
        elSvg("text", {
          x: proj.x(secreto.lng).toFixed(1),
          y: proj.y(secreto.lat).toFixed(1),
          "class": "rotulo-cidade faltante",
        }, gMarcas).textContent = secreto.nome;
      }
    } else {
      jogo.encerrado = true;
    }
    atualizarPlacar();
    $("input-palpite").disabled = true;
    $("btn-palpitar").disabled = true;
    $("btn-encerrar").hidden = true;
    $("btn-dica").hidden = true;
    $("alvo-clique").hidden = true;
    svg.classList.remove("modo-clique"); // fim da partida: os pontos podem voltar
    $("fim-acoes").hidden = false;
    $("btn-jogar-novo").hidden = false;
    $("btn-jogar-novo").textContent = "Jogar de novo";

    var pct = jogo.pct();
    var placar;
    if (jogoModo === "faixas" || jogoModo === "topn" || jogoModo === "cerco") {
      // cada dica pedida desconta um acerto do resultado final
      pct = Math.max(0, (jogo.achadosTotal - dicasUsadas) / jogo.alvosTotal);
      placar = jogo.achadosTotal + "/" + jogo.alvosTotal +
        (jogoModo === "faixas" ? " respostas" : jogoModo === "cerco" ? " vizinhos" : " cidades") +
        (jogoModo === "topn" && jogo.cfg.palpites
          ? " · " + jogo.palpitesGastos + "/" + jogo.cfg.palpites + " palpites" : "") +
        (dicasUsadas > 0 ? " (" + dicasUsadas + (dicasUsadas === 1 ? " dica" : " dicas") + ")" : "");
    } else if (jogoModo === "caminho") {
      placar = jogo.venceu
        ? jogo.saltos + (jogo.saltos === 1 ? " salto" : " saltos") + " (mínimo " + jogo.minSaltos + ")" +
          (jogo.dicasDadas > 0 ? " · " + jogo.dicasDadas + " em dicas" : "")
        : "desistiu a " + jogo.saltosRestantes() + " saltos do destino";
    } else if (jogoModo === "mancha") {
      // cada dica pedida desconta um município do resultado final
      pct = Math.max(0, (jogo.mancha.size - dicasUsadas) / jogo.alvosTotal);
      placar = fmtInt(jogo.mancha.size) + " municípios · " + fmtPop(jogo.popMancha) + " hab." +
        (dicasUsadas > 0 ? " (" + dicasUsadas + (dicasUsadas === 1 ? " dica" : " dicas") + ")" : "");
    } else if (jogoModo === "ponte") {
      placar = jogo.venceu
        ? "ligou com " + jogo.usados + (jogo.usados === 1 ? " município" : " municípios") +
          " (mínimo " + jogo.minMeio + ")" +
          (jogo.dicasDadas > 0 ? " · " + jogo.dicasDadas + " em dicas" : "")
        : "desistiu com " + jogo.usados + " municípios marcados";
    } else if (jogoModo === "ondestou") {
      placar = jogo.venceu
        ? "acertou em " + jogo.totalPalpites() +
          (jogo.totalPalpites() === 1 ? " palpite" : " palpites") +
          (jogo.dicasDadas > 0 ? " (" + jogo.dicasDadas + " em dicas)" : "")
        : "desistiu após " + jogo.palpites.length + " palpites";
    } else if (jogoModo === "clique") {
      placar = "erro médio " + fmtInt(Math.round(jogo.erroMedioKm())) + " km em " +
        jogo.resultados.length + " rodadas";
    } else if (jogoModo === "maiormenor") {
      placar = jogo.cfg.formato === "ordene"
        ? jogo.resultados.filter(function (r) { return r.perfeita; }).length + " de " +
          jogo.rodadas + " rodadas perfeitas"
        : jogo.acertos + " de " + jogo.rodadas + " acertos" +
          (jogo.melhorSequencia >= 3 ? " · melhor sequência " + jogo.melhorSequencia : "");
    } else if (jogoModo === "dist" && jogo.cfg.metrica === "cidades") {
      placar = fmtInt(jogo.cobertos.size) + " cidades";
    } else if (jogoModo === "dist" && jogo.cfg.metrica === "area") {
      placar = fmtArea(jogo.areaCoberta);
    } else if ((jogoModo === "dist" || jogoModo === "pop") && jogo.cfg.metrica === "pib") {
      placar = fmtPib(jogo.pibCoberto) + " de PIB";
    } else {
      placar = fmtPop(jogo.popCoberta) + " hab.";
    }
    var el = $("fim-jogo");
    el.hidden = false;
    if (!refazendoDiario) {
      SITE.rastrear("partida_encerrada", { modo: diarioAtual ? "diario" : jogoModo, pct: Math.round(pct * 100), desistiu: !!desistiu });
    }
    if (diarioAtual) {
      // o diário não entra nos recordes por configuração: tem o próprio
      // histórico, a sequência de dias e o resultado em emojis
      var resD = registrarDiario();
      var dadosD = lerDiario();
      var seq = sequenciaDiario(dadosD);
      var totalD = jogo.totalPalpites();
      el.className = jogo.venceu ? "recorde" : "";
      el.innerHTML = "<div class='resultado-topo'>" +
        (jogo.venceu ? "<span class='resultado-pct'>" + totalD + "</span>" : "") +
        "<span class='resultado-titulo'>" +
        (jogo.venceu ? (totalD === 1 ? "palpite. Na mosca!" : "palpites até achar") : "Não foi hoje") +
        "</span></div>" +
        "<div class='diario-emojis'>" + emojisDiario(resD) + "</div>" +
        "<div class='diario-seq'>" + (seq > 0 ? "<b>" + seq + (seq === 1 ? " dia seguido" : " dias seguidos") + "</b> · " : "") +
        "próximo desafio em <span id='diario-relogio'>" + tempoAteAmanha() + "</span></div>" +
        relatorioFinal(faltantes) + estatisticasDiario(dadosD, resD);
      $("linha-palpite").hidden = true; // hoje não há mais palpites a dar
      var secretoD = diarioAtual.secreto;
      seguinteSugerido = {
        rotulo: "Agora cite os vizinhos de " + secretoD.nome,
        acao: function () {
          SITE.rastrear("diario_seguinte", { modo: "cerco" });
          iniciarPreset("cerco", { alvo: secretoD.nome + ", " + secretoD.uf });
        },
      };
      ultimoResultado = { texto: textoDiario(diarioAtual.n, resD, seq), url: urlDiario() };
      clearInterval(relogioDiario);
      relogioDiario = setInterval(function () {
        var r = $("diario-relogio");
        if (r) r.textContent = tempoAteAmanha(); else clearInterval(relogioDiario);
      }, 1000);
      $("btn-jogar-novo").hidden = true; // uma jogada por dia
      $("btn-compartilhar").hidden = false;
      $("btn-compartilhar").textContent = "Compartilhar";
    } else {
      var res = RECORDES.registrar(jogoChave, {
        pct: pct,
        placar: placar,
        rotulo: jogoRotulo,
        tempoSeg: tempoSeg,
        data: new Date().toISOString(),
      });
      el.className = res.melhor ? "recorde" : "";
      el.innerHTML = "<div class='resultado-topo'><span class='resultado-pct'>" + fmtPct(pct) +
        "</span><span class='resultado-titulo'>" + tituloFim(motivo) + "</span></div>" +
        placar + " em " + fmtTempo(tempoSeg) + ".<br>" +
        (res.incomparavel
          ? "Seu recorde anterior era de uma versão antiga das regras ou dos dados — este resultado passa a valer como marca."
          : res.melhor
          ? "<b>Novo recorde pessoal nesta configuração!</b>"
          : "Seu recorde nesta configuração segue " + fmtPct(res.recorde.pct) +
            " (" + res.recorde.placar + ", " + fmtTempo(res.recorde.tempoSeg) + ").") +
        relatorioFinal(faltantes);
      // no modo com sorteio o link leva a semente: quem abrir joga a mesma
      // partida — o mesmo secreto, as mesmas cidades, o mesmo par da ponte
      ultimoResultado = {
        texto: "🗺️ Mapa Quiz · " + jogoRotulo + "\n" +
          "Fiz " + fmtPct(pct) + " (" + placar + ") em " + fmtTempo(tempoSeg) + ". Consegue bater?" +
          (sementePartida !== null ? " (mesma partida, pelo link)" : ""),
        url: urlDesafio(jogoChave, pct, sementePartida),
      };
      $("btn-compartilhar").hidden = false;
      $("btn-compartilhar").textContent = "Desafiar";
      atualizarRecordeUI();
    }
    mostrarSeguinte();
    SITE.mostrarAnuncios("resultado");
    // teclado e leitor de tela seguem para a ação seguinte (o resultado é
    // anunciado pela região viva #fim-jogo)
    var proxFoco = $("btn-jogar-novo").hidden ? $("btn-compartilhar") : $("btn-jogar-novo");
    if (!proxFoco.hidden) proxFoco.focus({ preventScroll: true });
  }

  // "Próximo passo" no fim da partida: a sugestão vem do preset que trouxe
  // o jogador até aqui (ex.: depois do duelo do seu estado, cite as 10
  // maiores dele).
  function mostrarSeguinte() {
    var btn = $("btn-seguinte");
    if (!seguinteSugerido) { btn.hidden = true; return; }
    btn.hidden = false;
    btn.textContent = seguinteSugerido.rotulo;
  }

  // Relatório pós-partida: o que de maior ficou de fora.
  function relatorioFinal(faltantes) {
    var itens;
    if (jogoModo === "maiormenor") {
      if (jogo.resultados.length === 0) return "";
      if (jogo.cfg.formato === "ordene") {
        var piorO = jogo.resultados.slice().sort(function (a, b) { return a.score - b.score; })[0];
        if (piorO.perfeita) return "<div class='relatorio'>Todas as rodadas em ordem perfeita!</div>";
        return "<div class='relatorio'>A rodada mais difícil (" + fmtPct(piorO.score) + " dos pares certos) — ordem certa: " +
          piorO.itens.map(function (p) { return nomeUF(p.m); }).join(" &lt; ") + ".</div>";
      }
      var erros = jogo.resultados.filter(function (r) { return !r.acertou; });
      if (erros.length === 0) return "<div class='relatorio'>Nenhum erro — intuição afiada!</div>";
      // o erro mais "grosso": a maior razão entre os dois valores
      erros.sort(function (a, b) { return b.razao - a.razao; });
      itens = erros.slice(0, 3).map(function (r) {
        var maior = r.maior === "a" ? r.a : r.b;
        var menor = r.maior === "a" ? r.b : r.a;
        return nomeUF(maior) + " &gt; " + nomeUF(menor) + " (" + fmtRazao(r.razao) + ")";
      });
      return "<div class='relatorio'>Para guardar: " + itens.join(" · ") + ".</div>";
    }
    if (jogoModo === "ondestou") {
      var s = jogo.secreto;
      return "<div class='relatorio'>" +
        (jogo.venceu ? "O município era " : "O município era <b>") + nomeUF(s) +
        (jogo.venceu ? "" : "</b>") + " — " + fmtPop(s.pop) + " hab." +
        (s.capital ? " (capital)" : "") + "</div>";
    }
    if (jogoModo === "clique") {
      if (jogo.resultados.length === 0) return "";
      var piores = jogo.resultados.slice().sort(function (a, b) { return b.distKm - a.distKm; });
      itens = piores.slice(0, 3).map(function (r) {
        return nomeUF(r.mun) + " (" + fmtInt(Math.round(r.distKm)) + " km)";
      });
      var acertos = jogo.resultados.filter(function (r) { return r.score >= 0.995; }).length;
      return "<div class='relatorio'>" +
        (acertos > 0 ? "Na mosca (até 15 km): <b>" + acertos + "</b>. " : "") +
        "Piores erros: " + itens.join(" · ") + ".</div>";
    }
    if (jogoModo === "caminho") {
      if (!jogo.venceu) {
        return "<div class='relatorio'>Você parou em <b>" + nomeUF(jogo.atual) +
          "</b> — o traçado pontilhado mostra um caminho mínimo (" +
          jogo.minSaltos + " saltos).</div>";
      }
      return "<div class='relatorio'>" + (jogo.saltos + jogo.dicasDadas <= jogo.minSaltos
        ? "Caminho perfeito — impossível fazer em menos saltos!"
        : "O mínimo eram " + jogo.minSaltos + " saltos — o traçado pontilhado mostra um caminho ótimo.") +
        "</div>";
    }
    if (jogoModo === "ponte") {
      return "<div class='relatorio'>" + (!jogo.venceu
        ? "O traçado pontilhado mostra uma ligação mínima (" + jogo.minMeio + " municípios no meio)."
        : jogo.usados + jogo.dicasDadas <= jogo.minMeio
        ? "Ponte perfeita — impossível ligar com menos municípios!"
        : "Dava para ligar com " + jogo.minMeio + " municípios — o traçado pontilhado mostra como.") +
        "</div>";
    }
    if (jogoModo === "mancha") {
      var foraM = jogo.maioresDeFora(5);
      if (foraM.length === 0) return "";
      return "<div class='relatorio'>Maiores vizinhos da mancha que ficaram de fora: " +
        foraM.map(function (m) { return nomeUF(m) + " — " + fmtPop(m.pop); }).join(" · ") +
        ".</div>";
    }
    if (jogoModo === "dist" || jogoModo === "pop") {
      // no objetivo de área/PIB, "maior" é pelo próprio critério; nos demais,
      // por população
      var criterio = jogo.cfg.metrica === "area" || jogo.cfg.metrica === "pib"
        ? jogo.cfg.metrica : "pop";
      var fora = jogo.universo.filter(function (m) { return !jogo.cobertos.has(m.idx); });
      if (fora.length === 0) return "";
      var maiores = criterio === "pop"
        ? fora.slice(0, 5) // o universo já vem ordenado por população
        : fora.slice().sort(function (a, b) { return b[criterio] - a[criterio]; }).slice(0, 5);
      itens = maiores.map(function (m) {
        return nomeUF(m) + " — " + (criterio === "area" ? fmtArea(m.area) :
          criterio === "pib" ? fmtPib(m.pib) : fmtPop(m.pop));
      });
      return "<div class='relatorio'>Ficou na mesa: <b>" +
        (criterio === "area" ? fmtArea(jogo.uniArea - jogo.areaCoberta)
          : criterio === "pib" ? fmtPib(jogo.uniPib - jogo.pibCoberto) + " de PIB"
          : fmtPop(jogo.uniPop - jogo.popCoberta) + " hab.") + "</b> em " +
        fmtInt(fora.length) + " cidades.<br>" +
        "Maiores esquecidas: " + itens.join(" · ") + ".</div>";
    }
    if (!faltantes || faltantes.length === 0) return "";
    if (jogoModo === "topn") {
      itens = faltantes.slice(0, 5).map(function (par) {
        return par.rank + "º " + nomeUF(par.mun);
      });
      return "<div class='relatorio'>Maiores que faltaram: " + itens.join(" · ") +
        (faltantes.length > 5 ? " · e mais " + (faltantes.length - 5) : "") + ".</div>";
    }
    var maiores = faltantes.slice().sort(function (a, b) { return b.mun.pop - a.mun.pop; });
    itens = maiores.slice(0, 5).map(function (par) {
      return nomeUF(par.mun) + " — " + fmtPop(par.mun.pop);
    });
    return "<div class='relatorio'>Maiores respostas perdidas: " + itens.join(" · ") +
      (faltantes.length > 5 ? " · e mais " + (faltantes.length - 5) : "") + ".</div>";
  }

  // ---------------- desenho e lista das faixas ----------------
  function desenharFaixas(jogo) {
    var cfg = jogo.cfg;
    // recorta sombras e linhas na área do universo (importa quando a região é
    // uma UF só; no Brasil inteiro equivale aos limites do mapa)
    var ext = extentDe(jogo.universo, 0.4);
    var exX1 = proj.x(ext.lngMin), exX2 = proj.x(ext.lngMax);
    var exY1 = proj.y(ext.latMax), exY2 = proj.y(ext.latMin);
    // Os rótulos ("A1 0/2") têm tamanho fixo na tela; numa faixa estreita
    // demais (grade de 50 km no Brasil inteiro, por exemplo) eles cobririam
    // o mapa. Até que fração visível o rótulo cabe no espaço da faixa? Além
    // dela, aplicarViewBox esconde os rótulos até o zoom aproximar.
    var f0 = jogo.faixas[0];
    if (!f0) zoomMaxRotulos = Infinity;
    else if (cfg.tipo === "lat") zoomMaxRotulos = (proj.y(f0.latInf) - proj.y(f0.latSup)) / 16;
    else if (cfg.tipo === "lng") zoomMaxRotulos = (proj.x(f0.lngLeste) - proj.x(f0.lngOeste)) / 34;
    else if (cfg.tipo === "grade") zoomMaxRotulos = Math.min(
      (proj.x(f0.lngLeste) - proj.x(f0.lngOeste)) / 60,
      (proj.y(f0.latInf) - proj.y(f0.latSup)) / 16);
    else zoomMaxRotulos = ((proj.y(0) - proj.y(1)) / GEO.KM_POR_GRAU) * cfg.largura / 16;
    atualizarRotulosFaixas();
    jogo.faixas.forEach(function (f) {
      var cx, cy;
      if (cfg.tipo === "lat") {
        var y1 = proj.y(Math.min(f.latSup, ext.latMax));
        var y2 = proj.y(Math.max(f.latInf, ext.latMin));
        f._elArea = elSvg("rect", { x: exX1.toFixed(1), y: y1.toFixed(1), width: (exX2 - exX1).toFixed(1), height: (y2 - y1).toFixed(1), "class": "faixa-area" }, gFaixas);
        elSvg("line", { x1: exX1.toFixed(1), y1: y2.toFixed(1), x2: exX2.toFixed(1), y2: y2.toFixed(1), "class": "linha-faixa" }, gFaixas);
        cx = exX1 + 8; cy = (y1 + y2) / 2 + 4;
      } else if (cfg.tipo === "lng") {
        var x1 = proj.x(Math.max(f.lngOeste, ext.lngMin));
        var x2 = proj.x(Math.min(f.lngLeste, ext.lngMax));
        f._elArea = elSvg("rect", { x: x1.toFixed(1), y: exY1.toFixed(1), width: (x2 - x1).toFixed(1), height: (exY2 - exY1).toFixed(1), "class": "faixa-area" }, gFaixas);
        elSvg("line", { x1: x2.toFixed(1), y1: exY1.toFixed(1), x2: x2.toFixed(1), y2: exY2.toFixed(1), "class": "linha-faixa" }, gFaixas);
        cx = (x1 + x2) / 2 - 8; cy = exY1 + 14;
      } else if (cfg.tipo === "grade") {
        var gx1 = proj.x(Math.max(f.lngOeste, ext.lngMin));
        var gx2 = proj.x(Math.min(f.lngLeste, ext.lngMax));
        var gy1 = proj.y(Math.min(f.latSup, ext.latMax));
        var gy2 = proj.y(Math.max(f.latInf, ext.latMin));
        f._elArea = elSvg("rect", { x: gx1.toFixed(1), y: gy1.toFixed(1), width: (gx2 - gx1).toFixed(1), height: (gy2 - gy1).toFixed(1), "class": "faixa-area" }, gFaixas);
        elSvg("rect", { x: gx1.toFixed(1), y: gy1.toFixed(1), width: (gx2 - gx1).toFixed(1), height: (gy2 - gy1).toFixed(1), "class": "linha-faixa" }, gFaixas);
        cx = gx1 + 3; cy = gy1 + 12;
      } else {
        // anel: a área é a coroa entre os dois raios (fill-rule evenodd faz o
        // círculo interno virar buraco)
        var dAnel = caminhoGeodesico(cfg.centro.lat, cfg.centro.lng, f.kmExterno) +
          (f.kmInterno > 0 ? caminhoGeodesico(cfg.centro.lat, cfg.centro.lng, f.kmInterno) : "");
        f._elArea = elSvg("path", { d: dAnel, "fill-rule": "evenodd", "class": "faixa-area" }, gFaixas);
        elSvg("path", { d: caminhoGeodesico(cfg.centro.lat, cfg.centro.lng, f.kmExterno), "class": "linha-faixa" }, gFaixas);
        var pMeio = GEO.destino(cfg.centro.lat, cfg.centro.lng, 0, (f.kmInterno + f.kmExterno) / 2);
        cx = proj.x(pMeio[1]) - 8; cy = proj.y(pMeio[0]) + 4;
      }
      atualizarAreaFaixa(f);
      f._elContador = elSvg("text", { x: cx.toFixed(1), y: cy.toFixed(1), "class": "contador-faixa" }, gFaixas);
      f._elContador.textContent = rotuloContador(f);
    });
    if (cfg.tipo === "aneis") {
      var cxC = proj.x(cfg.centro.lng), cyC = proj.y(cfg.centro.lat);
      elSvg("line", { x1: cxC - 5, y1: cyC, x2: cxC + 5, y2: cyC, "class": "marca-centro" }, gFaixas);
      elSvg("line", { x1: cxC, y1: cyC - 5, x2: cxC, y2: cyC + 5, "class": "marca-centro" }, gFaixas);
    }
  }

  function montarListaFaixas(jogo) {
    var alvo = $("lista-jogo");
    alvo.innerHTML = "";
    elFaixasLista = new Map();
    jogo.faixas.forEach(function (f) {
      var item = document.createElement("div");
      item.className = "item-faixa";
      alvo.appendChild(item);
      elFaixasLista.set(f.indice, item);
      atualizarItemFaixa(f);
    });
  }

  function atualizarItemFaixa(f) {
    if (!elFaixasLista) return;
    var item = elFaixasLista.get(f.indice);
    if (!item) return;
    var chips = f.alvos.map(function (m) {
      if (f.achados.has(m.idx)) return '<span class="chip achado">' + nomeUF(m) + "</span>";
      if (jogo && jogo.encerrado) return '<span class="chip faltante">' + nomeUF(m) + "</span>";
      return '<span class="chip">•••</span>';
    }).join("");
    item.className = "item-faixa" +
      (f.alvos.length > 0 && f.achados.size === f.alvos.length ? " completa" : "");
    item.innerHTML = '<div class="titulo-faixa"><span>' + f.rotulo + "</span><span>" +
      f.achados.size + "/" + f.alvos.length + "</span></div><div class='chips'>" + chips + "</div>";
  }

  // ---------------- lista do modo Top N ----------------
  // Faixas de tamanho para o placar "quantas já acertei desse porte"
  var FAIXAS_POP = [
    { min: 1e6, rotulo: "1 mi ou mais" },
    { min: 5e5, rotulo: "500 mil a 1 mi" },
    { min: 2e5, rotulo: "200 a 500 mil" },
    { min: 1e5, rotulo: "100 a 200 mil" },
    { min: 5e4, rotulo: "50 a 100 mil" },
    { min: 0, rotulo: "menos de 50 mil" },
  ];
  // idem para o ranking por PIB (valores em R$ mil, a unidade dos dados)
  var FAIXAS_PIB = [
    { min: 1e8, rotulo: "R$ 100 bi ou mais" },
    { min: 5e7, rotulo: "R$ 50 a 100 bi" },
    { min: 2e7, rotulo: "R$ 20 a 50 bi" },
    { min: 1e7, rotulo: "R$ 10 a 20 bi" },
    { min: 5e6, rotulo: "R$ 5 a 10 bi" },
    { min: 0, rotulo: "menos de R$ 5 bi" },
  ];
  var topnPorte = null;      // linhas de contagem por faixa de porte
  var topnValor = null;      // função município -> valor do ranking (pop ou pib)

  function montarListaTopN(jogo) {
    var alvo = $("lista-jogo");
    alvo.innerHTML = "";
    var porPib = jogo.cfg.metrica === "pib";
    topnValor = porPib
      ? function (m) { return m.pib; }
      : function (m) { return m.pop; };
    var item = document.createElement("div");
    item.className = "item-faixa";
    var chips = jogo.alvos.map(function (m, i) {
      return '<span class="chip" data-rank="' + (i + 1) + '">' + (i + 1) + " •••</span>";
    }).join("");
    var portes = (porPib ? FAIXAS_PIB : FAIXAS_POP).map(function (fx) {
      return { min: fx.min, rotulo: fx.rotulo, total: 0, achados: 0 };
    });
    // cada alvo cai na primeira faixa (de cima para baixo) que o valor alcança
    jogo.alvos.forEach(function (m) {
      for (var i = 0; i < portes.length; i++) {
        if (topnValor(m) >= portes[i].min) { portes[i].total++; break; }
      }
    });
    var htmlPortes = portes.map(function (p, i) {
      if (p.total === 0) return "";
      return "<div class='linha-porte'><span>" + p.rotulo +
        "</span><b id='topn-porte-" + i + "'>0/" + p.total + "</b></div>";
    }).join("");
    item.innerHTML = "<div class='titulo-faixa'><span>As " + jogo.alvosTotal +
      " maiores" + (porPib ? " por PIB" : "") + "</span><span id='topn-contador'>0/" + jogo.alvosTotal +
      "</span></div><div class='portes'>" + htmlPortes +
      "</div><div class='chips'>" + chips + "</div>";
    alvo.appendChild(item);
    topnChips = {};
    item.querySelectorAll(".chip").forEach(function (c) {
      topnChips[c.dataset.rank] = c;
    });
    topnPorte = portes.map(function (p, i) {
      p.el = document.getElementById("topn-porte-" + i);
      return p;
    });
  }

  function atualizarChipTopN(rank, mun, faltante) {
    var chip = topnChips && topnChips[rank];
    if (!chip) return;
    chip.textContent = rank + ". " + nomeUF(mun);
    chip.className = "chip " + (faltante ? "faltante" : "achado");
    var cont = document.getElementById("topn-contador");
    if (cont) cont.textContent = jogo.achadosTotal + "/" + jogo.alvosTotal;
    if (!faltante && topnPorte) {
      for (var i = 0; i < topnPorte.length; i++) {
        var p = topnPorte[i];
        if (topnValor(mun) >= p.min) {
          p.achados++;
          if (p.el) {
            p.el.textContent = p.achados + "/" + p.total;
            p.el.classList.toggle("completo", p.achados === p.total);
          }
          break;
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // Recordes (modal)
  // ------------------------------------------------------------------
  function abrirRecordes(soAtualizar) {
    if (!soAtualizar) $("nota-import").hidden = true;
    if (window.CONTA) atualizarConta();
    var lista = RECORDES.listar();
    var alvo = $("lista-recordes");
    if (lista.length === 0) {
      alvo.innerHTML = "<p class='modal-nota'>Nenhum recorde ainda — jogue uma partida!</p>";
    } else {
      alvo.innerHTML = "";
      lista.forEach(function (par) {
        var r = par.recorde;
        var item = document.createElement("div");
        item.className = "item-recorde";
        var data = r.data ? new Date(r.data).toLocaleDateString("pt-BR") : "—";
        // recorde de regras/dados de outra versão: fica marcado (o próximo
        // resultado nessa configuração o substitui, sem comparar)
        var antigo = !RECORDES.ehAtual(r);
        var esc = RECORDES.escaparHtml;
        item.innerHTML = "<div class='info'><b>" + fmtPct(r.pct) + "</b> — " + esc(r.placar || "") +
          " em " + fmtTempo(r.tempoSeg) +
          "<small>" + esc(r.rotulo || par.chave) + "</small>" +
          "<small>" + esc(data) + " · " + esc(r.jogos) + (r.jogos === 1 ? " jogo" : " jogos") +
          (antigo ? " · <span class='recorde-antigo' title='Feito com outra versão das regras ou dos dados: o próximo resultado substitui esta marca'>versão antiga</span>" : "") +
          "</small></div>";
        var btn = document.createElement("button");
        btn.className = "botao-sec";
        btn.textContent = "Apagar";
        btn.addEventListener("click", function () {
          RECORDES.apagar(par.chave);
          abrirRecordes();
          atualizarRecordeUI();
        });
        item.appendChild(btn);
        alvo.appendChild(item);
      });
    }
    // <dialog> nativo: showModal() prende o foco dentro e o Esc fecha;
    // o atributo hidden acompanha o estado (outros trechos o consultam)
    var modal = $("modal-recordes");
    modal.hidden = false;
    if (!modal.open) {
      if (modal.showModal) modal.showModal(); else modal.setAttribute("open", "");
    }
  }
  function fecharRecordes() {
    var modal = $("modal-recordes");
    if (modal.open && modal.close) modal.close(); // o evento "close" esconde
    else { modal.removeAttribute("open"); modal.hidden = true; }
  }

  // ------------------------------------------------------------------
  // Desafio por link: a chave de recorde já é a serialização canônica da
  // configuração, então o link carrega a chave (e o recorde de quem enviou
  // como marca a bater).
  // ------------------------------------------------------------------
  function baseDosLinks() {
    return /^https?:/.test(location.protocol) ? location.href.split("#")[0] : SITE.dominio;
  }
  // o link do Desafio do dia abre o desafio da data em que for aberto; vai
  // sem ?parâmetros, que são de como quem compartilha chegou aqui
  function urlDiario() {
    return baseDosLinks().split("?")[0].replace(/\/?$/, "/").replace(/\.html\/$/, ".html") + "#diario";
  }
  function urlDesafio(chave, pct, semente) {
    var url = baseDosLinks() + "#d=" + encodeURIComponent(chave);
    if (typeof pct === "number") url += "&rec=" + (Math.round(pct * 1000) / 10);
    if (semente !== null && semente !== undefined) url += "&seed=" + semente;
    return url;
  }
  function copiarDesafio() {
    var lido = lerConfig();
    if (lido.erro) {
      atualizarRecordeUI();
      return;
    }
    var rec = RECORDES.obter(lido.chave);
    // modo com sorteio: o link fixa a semente — e quem copia joga a mesma
    // partida na próxima vez que iniciar (senão o desafio seria só a config)
    var semente = null;
    if (MODOS_COM_SORTEIO[modoAtual] && !(modoAtual === "cerco" && lido.cfg.alvo)) {
      if (!sementeDesafio || sementeDesafio.modo !== modoAtual) {
        sementeDesafio = { modo: modoAtual, semente: MODOS.novaSemente() };
      }
      semente = sementeDesafio.semente;
      var banner = $("desafio-banner");
      banner.hidden = false;
      banner.innerHTML = "<b>Sorteio fixado no link:</b> quem abrir joga exatamente a mesma partida que você — " +
        "sua próxima partida neste modo usa esse sorteio.";
    }
    var url = urlDesafio(lido.chave, rec ? rec.pct : undefined, semente);
    SITE.rastrear("desafio_copiado", { modo: modoAtual });
    var btn = $("btn-desafio");
    function avisar() {
      btn.textContent = "✔ Link copiado!";
      setTimeout(function () { btn.textContent = "Desafiar"; }, 2500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(avisar, function () { prompt("Copie o link do desafio:", url); });
    } else {
      prompt("Copie o link do desafio:", url);
    }
  }

  function aplicarDesafioDaURL() {
    if (location.hash === "#diario") {
      // some da barra depois de usado: recarregar a página mais tarde (ou
      // abrir o mesmo link de novo nesta aba) funciona como esperado
      history.replaceState(null, "", location.pathname + location.search);
      SITE.rastrear("diario_via_link", {});
      iniciarDiario();
      return;
    }
    if (location.hash.indexOf("#d=") !== 0) return;
    var partes = location.hash.slice(3).split("&");
    var chave;
    // link cortado ou adulterado ("#d=%"): abre o jogo normalmente
    try { chave = decodeURIComponent(partes[0]); } catch (e) { return; }
    var recAlvo = null;
    var sementeURL = null;
    partes.slice(1).forEach(function (p) {
      if (p.indexOf("rec=") === 0) recAlvo = parseFloat(p.slice(4));
      if (p.indexOf("seed=") === 0) sementeURL = parseInt(p.slice(5), 10);
    });
    var tokens = chave.split("|");
    var modo = tokens[0];
    if (!DESCRICOES[modo]) return;
    sementeDesafio = sementeURL !== null && !isNaN(sementeURL) && MODOS_COM_SORTEIO[modo]
      ? { modo: modo, semente: sementeURL } : null;
    var p = {};
    tokens.slice(1).forEach(function (t) {
      var i = t.indexOf("=");
      if (i > 0) p[t.slice(0, i)] = t.slice(i + 1);
    });
    function setVal(id, v) { if (v !== undefined) $(id).value = v; }
    // preenche um campo de cidade ("Nome, UF") a partir do id do IBGE na chave
    function setCidade(id, idIbge) {
      if (idIbge === undefined) return;
      DADOS.municipios.forEach(function (m) {
        if (String(m.id) === idIbge) $(id).value = m.nome + ", " + m.uf;
      });
    }
    $("cfg-regiao").value = p.uf && NOMES_UF[p.uf] ? p.uf : "BR";
    if (modo === "dist" || modo === "pop") {
      if (modo === "dist") {
        setVal("cfg-dist-raio", p.raio);
        if (p.metrica) $("cfg-dist-metrica").value = p.metrica;
      } else {
        $("cfg-pop-metrica").value = p.metrica === "pib" ? "pib" : "pop";
        setVal(p.metrica === "pib" ? "cfg-pop-alvo-pib" : "cfg-pop-alvo", p.alvo);
      }
      $("cfg-" + modo + "-homonimos").checked = p.homonimos === "1";
      $("cfg-" + modo + "-bloqueio").checked = p.bloqueio === "1";
      $("cfg-" + modo + "-limite").value = p.tempo ? "tempo" : "palpites";
      setVal("cfg-" + modo + "-tempo", p.tempo);
      setVal("cfg-" + modo + "-palpites", p.palpites);
    } else if (modo === "ondestou") {
      setVal("cfg-onde-pool", p.pool);
    } else if (modo === "clique") {
      setVal("cfg-clique-pool", p.pool);
      setVal("cfg-clique-rodadas", p.rodadas);
    } else if (modo === "maratona" || modo === "estudo") {
      // maratona e estudo não têm parâmetros além da região
    } else if (modo === "caminho") {
      setCidade("cfg-caminho-origem", p.de);
      setCidade("cfg-caminho-destino", p.para);
    } else if (modo === "cerco") {
      $("cfg-cerco-alvo").value = "";
      setCidade("cfg-cerco-alvo", p.alvo);
      setVal("cfg-cerco-pool", p.pool);
    } else if (modo === "mancha") {
      $("cfg-mancha-limite").value = p.tempo ? "tempo" : "livre";
      setVal("cfg-mancha-tempo", p.tempo);
    } else if (modo === "ponte") {
      setVal("cfg-ponte-pool", p.pool);
    } else if (modo === "maiormenor") {
      if (p.formato) $("cfg-mm-formato").value = p.formato;
      if (p.metrica && MODOS.METRICAS[p.metrica]) $("cfg-mm-metrica").value = p.metrica;
      setVal("cfg-mm-rodadas", p.rodadas);
      setVal("cfg-mm-pool", p.pool);
    } else if (modo === "faixas") {
      if (p.tipo) $("cfg-faixas-tipo").value = p.tipo;
      $("rotulo-centro").hidden = $("cfg-faixas-tipo").value !== "aneis";
      setVal("cfg-faixas-largura", p.largura);
      setVal("cfg-faixas-topn", p.top);
      setCidade("cfg-faixas-centro", p.centro);
      $("cfg-faixas-limite").value = p.tempo ? "tempo" : "livre";
      setVal("cfg-faixas-tempo", p.tempo);
    } else {
      setVal("cfg-topn-n", p.n);
      $("cfg-topn-metrica").value = p.metrica === "pib" ? "pib" : "pop";
      $("cfg-topn-limite").value = p.tempo ? "tempo" : p.palpites ? "palpites" : "livre";
      setVal("cfg-topn-tempo", p.tempo);
      setVal("cfg-topn-palpites", p.palpites);
      if (p.palpites) topnPalpitesEditado = true; // o número veio no desafio
    }
    atualizarCamposLimite();
    selecionarModo(modo);
    var lido = lerConfig();
    if (lido.erro) return;
    var banner = $("desafio-banner");
    banner.hidden = false;
    banner.innerHTML = "<b>Desafio recebido:</b> " + lido.rotulo + ".<br>" +
      (recAlvo !== null && !isNaN(recAlvo)
        ? "Marca a bater: <b>" +
          recAlvo.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%</b> — "
        : "") +
      (sementeDesafio ? "o sorteio é o mesmo de quem enviou — " : "") +
      "aperte Iniciar jogo e boa sorte!";
  }

  // ------------------------------------------------------------------
  // Tooltip e zoom/pan
  // ------------------------------------------------------------------
  var tooltip = $("tooltip");
  // O tooltip responde ao ponto da sede e, com Formas ligado, ao polígono
  // inteiro do município. Só elementos marcados têm pointer-events no CSS,
  // então um alvo com data-idx aqui nunca entrega cidade não descoberta.
  svg.addEventListener("mousemove", function (ev) {
    var t = ev.target;
    if (t.dataset && t.dataset.idx !== undefined &&
        (t.tagName === "path" || t.getAttribute("class") !== "cidade")) {
      var m = DADOS.municipios[+t.dataset.idx];
      tooltip.innerHTML = "<b>" + nomeUF(m) + "</b> · " + fmtInt(m.pop) + " hab. · " +
        fmtArea(m.area) + " · PIB " + fmtPib(m.pib);
      tooltip.hidden = false;
      var wrap = $("mapa-wrap").getBoundingClientRect();
      tooltip.style.left = ev.clientX - wrap.left + 14 + "px";
      tooltip.style.top = ev.clientY - wrap.top + 10 + "px";
    } else {
      tooltip.hidden = true;
    }
  });
  svg.addEventListener("mouseleave", function () { tooltip.hidden = true; });

  // aplica um fator de zoom mantendo o ponto (fx, fy) — frações 0..1 da área
  // visível — parado na tela
  function zoomEm(fator, fx, fy) {
    var novoW = Math.min(vbBase.w, Math.max(vbBase.w / 40, vb.w * fator));
    var novoH = novoW * (vbBase.h / vbBase.w);
    vb.x = Math.max(0, Math.min(vbBase.w - novoW, vb.x + fx * (vb.w - novoW)));
    vb.y = Math.max(0, Math.min(vbBase.h - novoH, vb.y + fy * (vb.h - novoH)));
    vb.w = novoW;
    vb.h = novoH;
    aplicarViewBox();
  }

  svg.addEventListener("wheel", function (ev) {
    ev.preventDefault();
    var p = pontoDoMapa(ev.clientX, ev.clientY);
    zoomEm(ev.deltaY < 0 ? 1 / 1.25 : 1.25,
      Math.max(0, Math.min(1, (p.x - vb.x) / vb.w)),
      Math.max(0, Math.min(1, (p.y - vb.y) / vb.h)));
  }, { passive: false });

  $("btn-zoom-mais").addEventListener("click", function () { zoomEm(1 / 1.5, 0.5, 0.5); });
  $("btn-zoom-menos").addEventListener("click", function () { zoomEm(1.5, 0.5, 0.5); });
  $("btn-zoom-zerar").addEventListener("click", function () {
    vb = { x: vbBase.x, y: vbBase.y, w: vbBase.w, h: vbBase.h };
    aplicarViewBox();
  });

  // Arrasto, toque e pinça via Pointer Events: mouse e dedo seguem o mesmo
  // caminho — um ponteiro arrasta (ou clica), dois fazem pinça (zoom). O
  // touch-action: none no CSS impede o navegador de rolar/ampliar a página
  // por cima do mapa; o setPointerCapture garante o pointerup mesmo quando o
  // dedo sai do mapa no meio do gesto.
  var arrasto = null;
  var ponteiros = [];    // ponteiros (dedos/mouse) ativos sobre o mapa
  var pinca = null;      // distância e centro da pinça no quadro anterior
  var ultimoToque = null; // para o toque duplo (restaura o mapa inteiro)

  function acharPonteiro(id) {
    for (var i = 0; i < ponteiros.length; i++) if (ponteiros[i].id === id) return i;
    return -1;
  }
  function medidaPinca() {
    var dx = ponteiros[0].x - ponteiros[1].x;
    var dy = ponteiros[0].y - ponteiros[1].y;
    return {
      d: Math.max(20, Math.sqrt(dx * dx + dy * dy)),
      cx: (ponteiros[0].x + ponteiros[1].x) / 2,
      cy: (ponteiros[0].y + ponteiros[1].y) / 2,
    };
  }

  svg.addEventListener("pointerdown", function (ev) {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    if (svg.setPointerCapture) {
      try { svg.setPointerCapture(ev.pointerId); } catch (e) {}
    }
    if (acharPonteiro(ev.pointerId) === -1) {
      ponteiros.push({ id: ev.pointerId, x: ev.clientX, y: ev.clientY });
    }
    if (ponteiros.length === 1) {
      arrasto = { x: ev.clientX, y: ev.clientY, vbx: vb.x, vby: vb.y };
      // o alvo original importa no modo estudo (o pointer capture retarga os
      // eventos seguintes para o próprio <svg>)
      cliqueInicio = { x: ev.clientX, y: ev.clientY, alvo: ev.target };
      svg.classList.add("arrastando");
    } else if (ponteiros.length === 2) {
      // entrou o segundo dedo: vira pinça — e deixa de poder ser um clique
      arrasto = null;
      cliqueInicio = null;
      tooltip.hidden = true;
      pinca = medidaPinca();
    } else {
      pinca = null; // 3+ dedos: espera sobrarem dois
    }
  });

  svg.addEventListener("pointermove", function (ev) {
    var i = acharPonteiro(ev.pointerId);
    if (i === -1) return;
    ponteiros[i].x = ev.clientX;
    ponteiros[i].y = ev.clientY;
    if (ponteiros.length === 2 && pinca) {
      var agora = medidaPinca();
      // zoom em torno do centro dos dedos…
      var p = pontoDoMapa(agora.cx, agora.cy);
      zoomEm(pinca.d / agora.d,
        Math.max(0, Math.min(1, (p.x - vb.x) / vb.w)),
        Math.max(0, Math.min(1, (p.y - vb.y) / vb.h)));
      // …mais o deslocamento do próprio centro (pinça também arrasta)
      var escala = medidaMapa().escala;
      vb.x = Math.max(0, Math.min(vbBase.w - vb.w, vb.x - (agora.cx - pinca.cx) / escala));
      vb.y = Math.max(0, Math.min(vbBase.h - vb.h, vb.y - (agora.cy - pinca.cy) / escala));
      aplicarViewBox();
      pinca = agora;
    } else if (arrasto && ponteiros.length === 1) {
      var esc = medidaMapa().escala;
      vb.x = Math.max(0, Math.min(vbBase.w - vb.w, arrasto.vbx - (ev.clientX - arrasto.x) / esc));
      vb.y = Math.max(0, Math.min(vbBase.h - vb.h, arrasto.vby - (ev.clientY - arrasto.y) / esc));
      aplicarViewBox();
    }
  });

  function soltarPonteiro(ev, cancelado) {
    var i = acharPonteiro(ev.pointerId);
    if (i === -1) return;
    ponteiros.splice(i, 1);
    if (ponteiros.length === 1) {
      // da pinça sobrou um dedo: recomeça o arrasto de onde ele está
      arrasto = { x: ponteiros[0].x, y: ponteiros[0].y, vbx: vb.x, vby: vb.y };
      pinca = null;
      return;
    }
    if (ponteiros.length > 0) return;
    svg.classList.remove("arrastando");
    arrasto = null;
    pinca = null;
    var inicio = cliqueInicio;
    cliqueInicio = null;
    if (cancelado || !inicio) return;
    // tolerância maior no dedo: ninguém toca a tela com precisão de mouse
    var moveu = Math.abs(ev.clientX - inicio.x) + Math.abs(ev.clientY - inicio.y);
    if (moveu > (ev.pointerType === "mouse" ? 5 : 12)) {
      ultimoToque = null;
      return;
    }
    // toque duplo faz as vezes do duplo clique do mouse: restaura o zoom
    // (fora de uma partida de clique, em que dois toques são duas respostas)
    if (ev.pointerType !== "mouse") {
      var agoraMs = Date.now();
      var emClique = jogoModo === "clique" && jogo && !jogo.encerrado;
      if (!emClique && ultimoToque && agoraMs - ultimoToque.t < 350 &&
          Math.abs(ev.clientX - ultimoToque.x) + Math.abs(ev.clientY - ultimoToque.y) < 50) {
        ultimoToque = null;
        vb = { x: vbBase.x, y: vbBase.y, w: vbBase.w, h: vbBase.h };
        aplicarViewBox();
        return;
      }
      ultimoToque = { t: agoraMs, x: ev.clientX, y: ev.clientY };
    }
    // clique/toque num ponto (ou território) no modo estudo: abre a ficha
    if (jogoModo === "estudo" && jogo && inicio.alvo && inicio.alvo.dataset &&
        inicio.alvo.dataset.idx !== undefined) {
      var mEst = DADOS.municipios[+inicio.alvo.dataset.idx];
      if (!jogo.cfg.uf || mEst.uf === jogo.cfg.uf) selecionarMunEstudo(mEst, false);
      return;
    }
    // clique/toque (sem arrasto) no modo "Onde fica?": vira a resposta da rodada
    if (jogoModo !== "clique" || !jogo || jogo.encerrado) return;
    var p = pontoDoMapa(ev.clientX, ev.clientY);
    responderClique(proj.latDe(p.y), proj.lngDe(p.x));
  }
  svg.addEventListener("pointerup", function (ev) { soltarPonteiro(ev, false); });
  svg.addEventListener("pointercancel", function (ev) { soltarPonteiro(ev, true); });
  svg.addEventListener("dblclick", function () {
    // no meio de uma partida de clique, dois cliques são duas respostas — não
    // podem também resetar o zoom
    if (jogoModo === "clique" && jogo && !jogo.encerrado) return;
    vb = { x: vbBase.x, y: vbBase.y, w: vbBase.w, h: vbBase.h };
    aplicarViewBox();
  });

  // ------------------------------------------------------------------
  // Ligações da interface
  // ------------------------------------------------------------------
  document.querySelectorAll(".carta-modo").forEach(function (carta) {
    carta.addEventListener("click", function () {
      selecionarModo(carta.dataset.modo);
    });
  });

  // voltar da configuração para a lista de modos
  $("btn-voltar-modos").addEventListener("click", function () {
    abandonarJogo();
    mostrarTela("modos");
  });

  // sair da partida para a configuração (a maratona salva antes)
  function voltarParaConfig() {
    var eraDiario = !!diarioAtual;
    abandonarJogo();
    $("linha-palpite").hidden = false;
    // o desafio do dia não tem configuração: volta para a lista de modos
    if (eraDiario) { mostrarTela("modos"); return; }
    atualizarRecordeUI();
    mostrarTela("config");
  }
  $("btn-config-jogo").addEventListener("click", function () {
    // sair da maratona é o momento de mandar o progresso para a conta (é um
    // clique: dá para renovar o token se ele venceu)
    var eraMaratona = jogoModo === "maratona" && jogo && !jogo.encerrado;
    voltarParaConfig();
    if (eraMaratona && window.CONTA && CONTA.estado().ligado) CONTA.sincronizarNoGesto("saida", 8000);
  });
  $("btn-mudar-config").addEventListener("click", voltarParaConfig);
  $("btn-jogar-novo").addEventListener("click", iniciar);
  $("btn-seguinte").addEventListener("click", function () {
    if (!seguinteSugerido || !seguinteSugerido.acao) return;
    var acao = seguinteSugerido.acao;
    seguinteSugerido = null;
    acao();
  });

  // ------------------------------------------------------------------
  // Presets: um clique e a partida começa com uma configuração recomendada
  // (a personalização fica dobrada embaixo). Usado pelos convites da tela
  // inicial e pelo "próximo passo" do fim da partida.
  // ------------------------------------------------------------------
  // campos do formulário por modo (id do campo -> nome no objeto de valores)
  var CAMPOS_PRESET = {
    dist: { raio: "cfg-dist-raio", limite: "cfg-dist-limite", palpites: "cfg-dist-palpites", tempo: "cfg-dist-tempo", metrica: "cfg-dist-metrica" },
    pop: { metrica: "cfg-pop-metrica", alvo: "cfg-pop-alvo", limite: "cfg-pop-limite", palpites: "cfg-pop-palpites" },
    topn: { n: "cfg-topn-n", metrica: "cfg-topn-metrica", limite: "cfg-topn-limite", tempo: "cfg-topn-tempo", palpites: "cfg-topn-palpites" },
    faixas: { tipo: "cfg-faixas-tipo", largura: "cfg-faixas-largura", top: "cfg-faixas-topn", limite: "cfg-faixas-limite" },
    ondestou: { pool: "cfg-onde-pool" },
    clique: { pool: "cfg-clique-pool", rodadas: "cfg-clique-rodadas" },
    cerco: { pool: "cfg-cerco-pool", alvo: "cfg-cerco-alvo" },
    ponte: { pool: "cfg-ponte-pool" },
    mancha: { limite: "cfg-mancha-limite", tempo: "cfg-mancha-tempo" },
    maiormenor: { formato: "cfg-mm-formato", metrica: "cfg-mm-metrica", rodadas: "cfg-mm-rodadas", pool: "cfg-mm-pool" },
    maratona: {}, estudo: {}, caminho: {},
  };
  function iniciarPreset(modo, valores, seguinte) {
    valores = valores || {};
    $("cfg-regiao").value = valores.uf && NOMES_UF[valores.uf] ? valores.uf : "BR";
    var campos = CAMPOS_PRESET[modo] || {};
    Object.keys(campos).forEach(function (nome) {
      if (valores[nome] !== undefined) $(campos[nome]).value = valores[nome];
    });
    atualizarCamposLimite();
    selecionarModo(modo);
    seguinteSugerido = seguinte ? { rotulo: seguinte.rotulo, acao: seguinte.acao, paraProxima: true } : null;
    iniciar();
  }

  // ---------------- convites da tela inicial ----------------
  var LS_UF_CASA = "mapaquiz.uf";
  var selUF = $("convite-uf");
  Object.keys(NOMES_UF).sort(function (a, b) {
    return NOMES_UF[a].localeCompare(NOMES_UF[b]);
  }).forEach(function (uf) {
    var op = document.createElement("option");
    op.value = uf;
    op.textContent = NOMES_UF[uf] + " (" + uf + ")";
    selUF.appendChild(op);
  });
  // sem escolha guardada, começa pelo estado mais populoso (a lista é
  // alfabética, e "Acre" por padrão não convida ninguém)
  var ufCasa = null;
  try { ufCasa = localStorage.getItem(LS_UF_CASA); } catch (e) {}
  selUF.value = ufCasa && NOMES_UF[ufCasa] ? ufCasa : "SP";
  selUF.addEventListener("change", function () {
    try { localStorage.setItem(LS_UF_CASA, selUF.value); } catch (e) {}
  });
  // Duelo de cidades do estado (sem teclado); estados pequenos precisam de
  // um porte menor para haver pares suficientes. No fim, o próximo passo:
  // citar as 10 maiores do estado.
  $("btn-convite-estado").addEventListener("click", function () {
    var uf = selUF.value;
    try { localStorage.setItem(LS_UF_CASA, uf); } catch (e) {}
    var comPop = function (min) {
      return DADOS.municipios.filter(function (m) { return m.uf === uf && m.pop >= min; }).length;
    };
    var pool = comPop(50000) >= 24 ? 50000 : comPop(20000) >= 24 ? 20000 : 0;
    SITE.rastrear("convite_estado", { uf: uf });
    iniciarPreset("maiormenor", { uf: uf, formato: "duelo", metrica: "pop", rodadas: 10, pool: pool }, {
      rotulo: "Agora cite as 10 maiores de " + uf,
      acao: function () {
        iniciarPreset("topn", { uf: uf, n: 10, metrica: "pop", limite: "livre" });
      },
    });
  });
  // maratona em andamento: o convite do meio vira "continuar"
  function atualizarConviteMaratona() {
    var todas = lerMaratonas();
    var melhor = null;
    Object.keys(todas).forEach(function (chave) {
      var p = todas[chave];
      if (!p || !p.ids || p.ids.length === 0) return;
      // chave: "BR", "SP", "SP:palavra" ou "SP:prefixo"
      var partes = chave.split(":");
      var reg = partes[0];
      if (reg !== "BR" && !NOMES_UF[reg]) return;
      if (!melhor || p.ids.length > melhor.n) {
        melhor = { reg: reg, variante: partes[1] === "prefixo" ? "prefixo" : partes[1] === "palavra" ? "palavra" : "completa", n: p.ids.length };
      }
    });
    var card = $("convite-maratona");
    if (!melhor) { card.hidden = true; return; }
    var total = melhor.reg === "BR" ? DADOS.total
      : DADOS.municipios.filter(function (m) { return m.uf === melhor.reg; }).length;
    card.hidden = false;
    card.dataset.regiao = melhor.reg;
    card.dataset.variante = melhor.variante;
    $("convite-maratona-texto").innerHTML = "<b>Continuar sua maratona" +
      (melhor.variante === "prefixo" ? " por 3 letras" : melhor.variante === "palavra" ? " por palavra" : "") +
      "</b><small>" + (melhor.reg === "BR" ? "Brasil inteiro" : NOMES_UF[melhor.reg]) + ": <b>" + fmtInt(melhor.n) +
      "</b> de " + fmtInt(total) + " municípios (" + fmtPct(melhor.n / total) + ")</small>";
  }
  $("convite-maratona").addEventListener("click", function () {
    var card = $("convite-maratona");
    var reg = card.dataset.regiao || "BR";
    $("cfg-maratona-variante").value = card.dataset.variante || "completa";
    iniciarPreset("maratona", { uf: reg === "BR" ? null : reg });
  });
  // ---------------- configuração dobrada ("Personalizar") ----------------
  function setPersonalizar(aberto) {
    $("config-avancado").hidden = !aberto;
    $("btn-personalizar").textContent = aberto ? "Ocultar opções" : "Personalizar";
    $("btn-personalizar").setAttribute("aria-expanded", aberto ? "true" : "false");
  }
  $("btn-personalizar").addEventListener("click", function () {
    setPersonalizar($("config-avancado").hidden);
  });

  // ------------------------------------------------------------------
  // Conta Google: bloco no modal de recordes + atalho no topo
  // ------------------------------------------------------------------
  function atualizarConta(s) {
    s = s || CONTA.estado();
    var bloco = $("bloco-conta");
    var topo = $("btn-conta");
    if (!s.disponivel) { bloco.hidden = true; topo.hidden = true; return; }
    bloco.hidden = false;
    topo.hidden = false;
    topo.classList.toggle("ligado", s.ligado);
    topo.title = s.ligado ? "Conta Google: " + (s.email || "conectada") : "Entrar com Google para sincronizar o progresso";
    $("rotulo-conta").textContent = s.ligado ? (s.pendente ? " Sincronizar" : " Conta") : " Entrar";
    var texto;
    if (!s.ligado) {
      texto = "<b>Leve seu progresso para todos os seus aparelhos.</b><br>" +
        "Entre com a conta Google: recordes, maratona, pontos cegos e Desafio do dia passam a ser " +
        "sincronizados. O arquivo fica na pasta de dados de aplicativo do <b>seu</b> Google Drive " +
        "(invisível para você e para outros apps) — nada passa por servidor do jogo." +
        (s.avisoRevogar ? "<br>Não deu para revogar o acesso do jogo automaticamente: remova-o em " +
          "<a href='https://myaccount.google.com/permissions' target='_blank' rel='noopener'>Apps com acesso à sua conta Google</a>." : "");
    } else {
      var quando = CONTA.tempoDesde(s.ultimaSync);
      texto = "<b>Conectado" + (s.email ? " como " + RECORDES.escaparHtml(s.email) : "") + ".</b><br>" +
        (s.ocupado ? "Sincronizando…"
          : s.erro ? RECORDES.escaparHtml(s.erro)
          : s.pendente && !s.tokenValido ? "Há mudanças para enviar — toque em Sincronizar agora (a sessão do Google venceu)."
          : s.pendente ? "Mudanças a enviar em instantes…"
          : quando ? "Sincronizado " + quando + "." : "Ainda não sincronizado.");
    }
    $("conta-texto").innerHTML = texto;
    $("btn-conta-entrar").hidden = s.ligado;
    $("btn-conta-sync").hidden = !s.ligado;
    $("btn-conta-sync").disabled = s.ocupado;
    $("btn-conta-sair").hidden = !s.ligado;
  }
  $("btn-conta-entrar").addEventListener("click", function () {
    var btn = this;
    btn.disabled = true;
    btn.textContent = "Abrindo o Google…";
    CONTA.entrar(function () {
      btn.disabled = false;
      btn.textContent = "Entrar com Google";
      atualizarRecordeUI();
      abrirRecordes(true);
    });
  });
  $("btn-conta-sync").addEventListener("click", function () {
    CONTA.sincronizarNoGesto("manual", 0, function () {
      atualizarRecordeUI();
      abrirRecordes(true);
    });
  });
  $("btn-conta-sair").addEventListener("click", function () {
    if (!confirm("Desconectar a conta Google neste aparelho? O progresso continua salvo aqui e no seu Drive.")) return;
    CONTA.sair();
  });
  $("btn-conta").addEventListener("click", function () { abrirRecordes(); });
  CONTA.ouvir(atualizarConta);
  CONTA.init({
    exportar: exportarBackup,
    importar: importarBackup,
    aoImportar: function () {
      atualizarRecordeUI();
      atualizarConviteMaratona();
      if (!$("modal-recordes").hidden) abrirRecordes(true);
    },
  });
  atualizarConta();

  $("cfg-faixas-tipo").addEventListener("change", function () {
    $("rotulo-centro").hidden = $("cfg-faixas-tipo").value !== "aneis";
  });
  // Orçamento de palpites do Top N: enquanto o jogador não mexer no campo,
  // ele acompanha o N escolhido com 20% de folga (100 maiores → 120 palpites).
  var topnPalpitesEditado = false;
  function sugerirPalpitesTopN() {
    if (topnPalpitesEditado || $("cfg-topn-limite").value !== "palpites") return;
    var n = parseInt($("cfg-topn-n").value, 10);
    if (isNaN(n)) return;
    $("cfg-topn-palpites").value = Math.min(2000, Math.max(1, Math.round(n * 1.2)));
  }

  function atualizarCamposLimite() {
    ["dist", "pop"].forEach(function (p) {
      var porTempo = $("cfg-" + p + "-limite").value === "tempo";
      $("rotulo-" + p + "-palpites").hidden = porTempo;
      $("rotulo-" + p + "-tempo").hidden = !porTempo;
    });
    $("rotulo-faixas-tempo").hidden = $("cfg-faixas-limite").value !== "tempo";
    $("rotulo-topn-tempo").hidden = $("cfg-topn-limite").value !== "tempo";
    $("rotulo-topn-palpites").hidden = $("cfg-topn-limite").value !== "palpites";
    $("rotulo-mancha-tempo").hidden = $("cfg-mancha-limite").value !== "tempo";
    // nos círculos por população, o campo do alvo acompanha a métrica
    var popPorPib = $("cfg-pop-metrica").value === "pib";
    $("rotulo-pop-alvo").hidden = popPorPib;
    $("rotulo-pop-alvo-pib").hidden = !popPorPib;
  }
  document.querySelectorAll(".sel-limite").forEach(function (s) {
    s.addEventListener("change", atualizarCamposLimite);
  });
  $("cfg-topn-palpites").addEventListener("input", function () { topnPalpitesEditado = true; });
  $("cfg-topn-limite").addEventListener("change", sugerirPalpitesTopN);
  $("cfg-topn-n").addEventListener("input", sugerirPalpitesTopN);
  $("cfg-pop-metrica").addEventListener("change", atualizarCamposLimite);
  document.querySelectorAll("#config input, #config select").forEach(function (c) {
    c.addEventListener("change", atualizarRecordeUI);
  });

  $("btn-iniciar").addEventListener("click", iniciar);
  // o pointerdown cancelado impede o botão de roubar o foco do campo de
  // texto — no celular isso manteria o teclado fechando e abrindo a cada OK
  $("btn-palpitar").addEventListener("pointerdown", function (ev) { ev.preventDefault(); });
  $("btn-palpitar").addEventListener("click", function () {
    palpitar();
    if (jogo && !jogo.encerrado && !$("linha-palpite").hidden) $("input-palpite").focus();
  });
  $("input-palpite").addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") { ev.preventDefault(); palpitar(); }
  });
  $("btn-encerrar").addEventListener("click", function () {
    if (!jogo || jogo.encerrado) return;
    if (jogoModo === "maratona") fimSessaoMaratona(false);
    else fimDeJogo(true);
  });
  $("btn-dica").addEventListener("pointerdown", function (ev) { ev.preventDefault(); });
  $("btn-dica").addEventListener("click", pedirDica);
  // vizinhos na ficha do modo estudo são links para a ficha deles
  $("alvo-clique").addEventListener("click", function (ev) {
    var a = ev.target.closest(".viz-estudo");
    if (!a || jogoModo !== "estudo" || !jogo) return;
    ev.preventDefault();
    selecionarMunEstudo(DADOS.municipios[+a.dataset.idx], true);
  });
  $("btn-zerar-maratona").addEventListener("click", function () {
    var regiao = ufDoJogo() || "BR";
    var variante = $("cfg-maratona-variante").value;
    var palavra = jogo && jogoModo === "maratona" ? !!jogo.cfg.palavra : variante === "palavra";
    var prefixo = jogo && jogoModo === "maratona" ? !!jogo.cfg.prefixo : variante === "prefixo";
    var nome = regiao === "BR" ? "do Brasil inteiro" : "de " + NOMES_UF[regiao];
    if (!confirm("Apagar TODO o progresso da maratona" + (prefixo ? " por 3 letras " : palavra ? " por palavra " : " ") + nome + "? Isso não tem volta.")) return;
    zerarMaratona(chaveMaratona(ufDoJogo(), palavra, prefixo));
    maratonaUltimos = [];
    if (jogo && jogoModo === "maratona") {
      jogo.encerrado = true; // não deixa abandonarJogo() salvar de volta o progresso
      voltarParaConfig();
    } else {
      atualizarRecordeUI();
    }
  });
  $("config").addEventListener("submit", function (ev) { ev.preventDefault(); });

  $("btn-satelite").addEventListener("click", function () {
    setSatelite(!svg.classList.contains("satelite"));
  });

  $("btn-pontos").addEventListener("click", function () {
    setPontosOcultos(!svg.classList.contains("sem-pontos"));
  });

  $("btn-formas").addEventListener("click", function () {
    setFormas(!formasLigadas);
  });
  $("btn-cor-estado").addEventListener("click", function () { setFormasCor("estado"); });
  $("btn-cor-pop").addEventListener("click", function () { setFormasCor("pop"); });
  // no celular as camadas ficam recolhidas atrás deste botão
  $("btn-camadas").addEventListener("click", function () {
    var aberto = $("botoes-mapa").classList.toggle("aberto");
    this.setAttribute("aria-expanded", aberto ? "true" : "false");
  });
  $("btn-formas-hd").addEventListener("click", function () {
    setFormasHD(!formasHD);
  });

  $("btn-desafio").addEventListener("click", copiarDesafio);
  $("btn-compartilhar").addEventListener("click", function () {
    if (!ultimoResultado) return;
    SITE.compartilhar(ultimoResultado.texto, this, ultimoResultado.url);
  });
  $("card-diario").addEventListener("click", iniciarDiario);
  if (SITE.temApoio()) {
    $("link-apoiar").hidden = false;
    $("link-apoiar").addEventListener("click", function (ev) { ev.preventDefault(); SITE.abrirApoio(); });
  }

  // Backup completo: recordes, maratona, municípios citados, desafio do dia
  // e preferências — tudo que o jogo guarda neste navegador, num JSON só.
  function exportarBackup() {
    return JSON.stringify({
      formato: "mapaquiz-backup",
      versao: 3,
      exportadoEm: new Date().toISOString(),
      recordes: JSON.parse(RECORDES.exportarJson()).recordes,
      maratona: lerMaratonas(),
      conhecimento: CONHECIMENTO.tudo(),
      citadas: CONHECIMENTO.comoCitadas(), // versões antigas do jogo só leem isto
      diario: lerDiario(),
    }, null, 2);
  }
  // Mescla um backup: recordes pelo critério de melhor; maratona por união
  // dos municípios (e o maior tempo); conhecimento (pontos cegos) pelo maior
  // contador de cada dimensão; diário por união dos dias. Só some daqui o
  // que foi apagado/zerado de propósito em outro aparelho (marcas "zerado
  // em" que viajam no backup). Vale para o arquivo importado à mão e para
  // o que vem do Drive na sincronização da conta. Chaves estranhas
  // ("__proto__", códigos que não são do IBGE…) são ignoradas.
  function importarBackup(texto) {
    var obj;
    try { obj = JSON.parse(texto); } catch (e) { return { ok: false, msg: "Arquivo inválido: não é um JSON." }; }
    if (!obj || typeof obj !== "object") return { ok: false, msg: "Arquivo não parece um backup deste jogo." };
    var r = RECORDES.importarJson(JSON.stringify({ recordes: obj.recordes || {} }));
    if (!r.ok) return r;
    var partes = [r.msg.replace(/^Backup importado: /, "").replace(/\.$/, "")];
    var novosPorRegiao = {};
    var tem =function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
    var objeto = function (v) { return v && typeof v === "object" && !Array.isArray(v) ? v : null; };
    var ehMarca = function (v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(v); };
    var regiaoValida = function (reg) { return /^[A-Z]{2}(:[a-z]+)?$/.test(reg); };
    var idValido = function (id) { return typeof id === "number" && id % 1 === 0 && id >= 1000000 && id <= 9999999; };
    if (objeto(obj.maratona)) {
      var minhas = lerMaratonas();
      var novosMar = 0;
      // zerados: vale a marca mais recente; o progresso daqui anterior a uma
      // marca nova de lá sai, e o de lá anterior à nossa marca não entra
      var zMeus = objeto(minhas[MARATONA_ZERADOS]) || {};
      var zDeles = objeto(obj.maratona[MARATONA_ZERADOS]) || {};
      var zeradasAgora = {};
      Object.keys(zDeles).forEach(function (reg) {
        if (!regiaoValida(reg) || !ehMarca(zDeles[reg])) return;
        if (zDeles[reg] > (tem(zMeus, reg) ? zMeus[reg] : "")) {
          zMeus[reg] = zDeles[reg];
          if (tem(minhas, reg)) { delete minhas[reg]; zeradasAgora[reg] = true; }
        }
      });
      if (Object.keys(zMeus).length) minhas[MARATONA_ZERADOS] = zMeus;
      Object.keys(obj.maratona).forEach(function (reg) {
        if (!regiaoValida(reg)) return;
        var deles = obj.maratona[reg];
        if (!deles || !Array.isArray(deles.ids)) return;
        var marcaDeles = tem(zDeles, reg) && ehMarca(zDeles[reg]) ? zDeles[reg] : "";
        if (marcaDeles < (tem(zMeus, reg) ? zMeus[reg] : "")) return;
        var minha = (tem(minhas, reg) && objeto(minhas[reg])) || { ids: [], tempoSeg: 0 };
        var ids = new Set(Array.isArray(minha.ids) ? minha.ids : []);
        var novosReg = [];
        deles.ids.forEach(function (id) {
          if (idValido(id) && !ids.has(id)) { ids.add(id); novosReg.push(id); }
        });
        novosMar += novosReg.length;
        if (novosReg.length) novosPorRegiao[reg] = novosReg;
        var parcial = historicoTermosParcial(minha) || historicoTermosParcial(deles);
        minha.ids = Array.from(ids);
        var termos = new Set(MODOS.JogoMaratona.termosSalvos(minha));
        MODOS.JogoMaratona.termosSalvos(deles).forEach(function (t) {
          if (typeof t === "string" && t.length <= 200) termos.add(t);
        });
        minha.historicoTermosParcial = parcial;
        minha.termos = Array.from(termos);
        var tempoDeles = typeof deles.tempoSeg === "number" && isFinite(deles.tempoSeg) ? deles.tempoSeg : 0;
        minha.tempoSeg = Math.max(minha.tempoSeg || 0, tempoDeles);
        if (!minha.ultimos && Array.isArray(deles.ultimos)) {
          minha.ultimos = deles.ultimos.filter(function (u) {
            return u && typeof u.t === "string" && Array.isArray(u.ids);
          }).slice(0, 8);
        }
        minhas[reg] = minha;
      });
      try { localStorage.setItem(LS_MARATONA, JSON.stringify(minhas)); } catch (e) {}
      if (novosMar) partes.push(novosMar + " município(s) a mais na maratona");
      if (Object.keys(zeradasAgora).length) partes.push("maratona zerada em outro aparelho");
      // maratona em andamento nesta região: os achados do outro aparelho
      // entram na partida agora, sem reiniciar — ou, se ela foi zerada lá,
      // a partida acaba aqui sem salvar de volta o progresso antigo
      if (jogo && jogoModo === "maratona" && !jogo.encerrado &&
          zeradasAgora[chaveMaratona(jogo.cfg.uf, jogo.cfg.palavra, jogo.cfg.prefixo)]) {
        jogo.encerrado = true;
        maratonaUltimos = [];
        voltarParaConfig();
      }
      if (jogo && jogoModo === "maratona" && !jogo.encerrado) {
        var regAtual = chaveMaratona(jogo.cfg.uf, jogo.cfg.palavra, jogo.cfg.prefixo);
        if (minhas[regAtual]) {
          jogo.absorverTermos(minhas[regAtual].termos);
          jogo.cfg.historicoTermosParcial = !!minhas[regAtual].historicoTermosParcial;
          atualizarTermosMaratona();
        }
        if (novosPorRegiao[regAtual]) absorverMaratona(novosPorRegiao[regAtual]);
      }
    }
    if ((obj.conhecimento && typeof obj.conhecimento === "object") ||
        (obj.citadas && typeof obj.citadas === "object")) {
      if (CONHECIMENTO.mesclar(obj.conhecimento, obj.citadas)) partes.push("pontos cegos mesclados");
    }
    if (obj.diario && objeto(obj.diario.dias)) {
      var meu = lerDiario();
      var novosDias = 0;
      Object.keys(obj.diario.dias).forEach(function (k) {
        if (k === "__proto__" || k === "constructor" || k === "prototype") return;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !diaValido(obj.diario.dias[k])) return;
        var dele = obj.diario.dias[k], meuDia = tem(meu.dias, k) ? meu.dias[k] : null;
        // partida terminada vence a em andamento; entre duas em andamento, a mais avançada
        var avancou = meuDia && meuDia.emAndamento && (!dele.emAndamento ||
          (Array.isArray(dele.ids) ? dele.ids.length : 0) > (Array.isArray(meuDia.ids) ? meuDia.ids.length : 0));
        if (!meuDia || avancou) { meu.dias[k] = dele; novosDias++; }
      });
      if (novosDias) {
        salvarDiario(meu);
        partes.push(novosDias + " dia(s) de desafio");
      }
      atualizarCardDiario();
    }
    return { ok: true, msg: "Backup importado: " + partes.join(", ") + ".", novosMaratona: novosPorRegiao };
  }
  // Achados da maratona vindos de outro aparelho, no meio da sessão.
  function absorverMaratona(ids) {
    var novos = jogo.absorver(ids);
    if (novos.length === 0) return;
    novos.forEach(function (m) {
      pintarPonto(m, "achada");
      atualizarContadorMaratona(m);
    });
    feedback(fmtInt(novos.length) + " município(s) que você citou em outro aparelho entraram aqui.", "ok");
    atualizarTermosMaratona();
    atualizarPlacar();
    if (jogo.encerrado) fimSessaoMaratona(true);
  }
  $("btn-exportar-recordes").addEventListener("click", function () {
    var blob = new Blob([exportarBackup()], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mapa-quiz-backup.json";
    a.click();
    URL.revokeObjectURL(a.href);
    SITE.rastrear("backup_exportado");
  });
  $("btn-importar-recordes").addEventListener("click", function () {
    $("arquivo-recordes").click();
  });
  $("arquivo-recordes").addEventListener("change", function () {
    var arq = this.files[0];
    this.value = "";
    if (!arq) return;
    var leitor = new FileReader();
    leitor.onload = function () {
      var r = importarBackup(leitor.result);
      var nota = $("nota-import");
      nota.hidden = false;
      nota.textContent = r.ok ? "✔ " + r.msg : r.msg;
      nota.style.color = r.ok ? "" : "var(--ruim)";
      abrirRecordes();
      atualizarRecordeUI();
    };
    leitor.readAsText(arq);
  });

  $("btn-recordes").addEventListener("click", function () { abrirRecordes(); });
  $("btn-fechar-recordes").addEventListener("click", fecharRecordes);
  // clique no fundo escurecido (fora da caixa) fecha
  $("modal-recordes").addEventListener("click", function (ev) {
    if (ev.target === $("modal-recordes")) fecharRecordes();
  });
  // Esc (ou qualquer outro fechamento nativo) mantém o hidden em sincronia
  $("modal-recordes").addEventListener("close", function () { $("modal-recordes").hidden = true; });
  $("btn-limpar-recordes").addEventListener("click", function () {
    if (confirm("Apagar todos os recordes salvos neste navegador?")) {
      RECORDES.limparTudo();
      abrirRecordes();
      atualizarRecordeUI();
    }
  });

  // estado inicial: a tela de modos já está visível no HTML; um link de
  // desafio pula direto para a configuração do modo desafiado
  // em tela de toque, a dica de navegação fala de dedos, não de mouse
  if (TELA_DE_TOQUE) {
    $("dica-zoom").textContent = "pinça: zoom · arraste: mover · toque duplo: mapa inteiro";
  }
  atualizarCamposLimite();
  atualizarCardDiario();
  atualizarConviteMaratona();
  aplicarDesafioDaURL();
  // um link de desafio colado na aba já aberta também vale
  window.addEventListener("hashchange", aplicarDesafioDaURL);
  var corSalva = null;
  try { corSalva = localStorage.getItem(LS_FORMAS_COR); } catch (e) {}
  setFormasCor(corSalva);
  try {
    if (localStorage.getItem(LS_SATELITE) === "1") setSatelite(true);
    // a qualidade antes de ligar as formas, para pedir a malha certa de cara
    if (localStorage.getItem(LS_FORMAS_HD) === "1") setFormasHD(true);
    if (localStorage.getItem(LS_FORMAS) === "1") setFormas(true);
    setPontosOcultos(localStorage.getItem(LS_PONTOS) === "1");
  } catch (e) {
    setPontosOcultos(false);
  }
})();
