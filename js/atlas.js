"use strict";
// Cores do atlas: cada estado tem uma das quatro cores de um mapa político,
// sem que dois vizinhos repitam a cor (tests/atlas.test.cjs confere contra
// data/vizinhos.js). O mesmo índice serve ao fundo (tons claros, no CSS:
// .uf-cor-0 a .uf-cor-3) e à escala forte dos municípios acertados.
var ATLAS = (function () {
  // 0 rosa, 1 amarelo, 2 verde, 3 laranja
  var COR_UF = {
    AC: 1, AL: 3, AM: 0, AP: 3, BA: 2, CE: 1, DF: 1, ES: 1, GO: 3, MA: 2,
    MG: 0, MS: 1, MT: 2, PA: 1, PB: 2, PE: 0, PI: 3, PR: 0, RJ: 3, RN: 3,
    RO: 3, RR: 3, RS: 2, SC: 3, SE: 0, SP: 2, TO: 0,
  };

  // do município menor ao maior; a legenda (index.html) usa os mesmos tons
  var TONS = [
    ["#f093ae", "#e4688f", "#cf3f70", "#a9285a"],
    ["#f8cf4a", "#edb51c", "#d49a00", "#a97700"],
    ["#8fcb74", "#66b04d", "#43913a", "#2b702b"],
    ["#f5a06a", "#ee7f3e", "#d96220", "#b04a12"],
  ];
  var DEGRAUS = [30000, 100000, 500000]; // habitantes

  function corMunicipio(uf, pop) {
    var tom = 0;
    while (tom < DEGRAUS.length && pop >= DEGRAUS[tom]) tom++;
    return TONS[COR_UF[uf]][tom];
  }

  // nomes escritos no mapa da tela inicial: [texto, lng, lat]
  var NOMES_NO_MAPA = [
    ["Roraima", -61.3, 2.2], ["Amazonas", -64.6, -4.6], ["Pará", -52.9, -4.4],
    ["Maranhão", -45.3, -5.2], ["Ceará", -39.6, -5.2], ["Piauí", -42.9, -7.6],
    ["Tocantins", -48.3, -10.4], ["Rondônia", -62.9, -11], ["Bahia", -41.8, -12.6],
    ["Mato Grosso", -55.9, -13], ["Goiás", -50, -16.2], ["Minas Gerais", -44.6, -18.6],
    ["M. G. do Sul", -54.6, -20.6], ["São Paulo", -48.8, -22.2], ["Paraná", -51.7, -24.7],
    ["R. G. do Sul", -53.4, -29.6],
  ];

  function dentro(lng, lat, anel) {
    var c = false;
    for (var i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      var a = anel[i], b = anel[j];
      if ((a[1] > lat) !== (b[1] > lat) &&
          lng < (b[0] - a[0]) * (lat - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  // Os contornos de data/brasil_uf.js não dizem de que estado são: vale o
  // estado das sedes que caem dentro de cada um; ilhas sem sede ficam com o
  // do município mais próximo. Devolve [{uf, anel}], do maior ao menor.
  var SEDES_QUE_BASTAM = 5;
  function aneisPorUF(aneis, municipios) {
    return aneis.map(function (anel) {
      var x0 = 180, x1 = -180, y0 = 90, y1 = -90;
      anel.forEach(function (p) {
        x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
        y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
      });
      var votos = {}, uf = null;
      for (var i = 0; i < municipios.length && !(uf && votos[uf] >= SEDES_QUE_BASTAM); i++) {
        var m = municipios[i];
        if (m.lng < x0 || m.lng > x1 || m.lat < y0 || m.lat > y1 || !dentro(m.lng, m.lat, anel)) continue;
        votos[m.uf] = (votos[m.uf] || 0) + 1;
        if (!uf || votos[m.uf] > votos[uf]) uf = m.uf;
      }
      if (!uf) {
        var perto = Infinity;
        municipios.forEach(function (m) {
          var d = Math.pow(m.lng - anel[0][0], 2) + Math.pow(m.lat - anel[0][1], 2);
          if (d < perto) { perto = d; uf = m.uf; }
        });
      }
      return { uf: uf, anel: anel, tamanho: (x1 - x0) * (y1 - y0) };
    }).sort(function (a, b) { return b.tamanho - a.tamanho; });
  }

  return {
    COR_UF: COR_UF,
    TONS: TONS,
    NOMES_NO_MAPA: NOMES_NO_MAPA,
    corMunicipio: corMunicipio,
    aneisPorUF: aneisPorUF,
  };
})();
