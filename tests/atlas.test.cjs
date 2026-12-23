"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./_carregar.cjs");

const ctx = carregar(["data/municipios.js", "data/brasil_uf.js", "data/vizinhos.js", "js/atlas.js"]);
const { ATLAS, MUNICIPIOS, BRASIL_UF, VIZINHOS } = ctx;
const municipios = MUNICIPIOS.map((m) => ({ id: m[0], uf: m[2], lat: m[3], lng: m[4] }));

test("estados vizinhos nunca têm a mesma cor", () => {
  const uf = new Map(municipios.map((m) => [String(m.id), m.uf]));
  let divisas = 0;
  Object.keys(VIZINHOS).forEach((a) => {
    VIZINHOS[a].forEach((b) => {
      const ua = uf.get(String(a)), ub = uf.get(String(b));
      if (!ua || !ub || ua === ub) return;
      divisas++;
      assert.notEqual(ATLAS.COR_UF[ua], ATLAS.COR_UF[ub], `${ua} e ${ub}`);
    });
  });
  assert.ok(divisas > 500, `só ${divisas} divisas interestaduais conferidas`);
});

test("cada contorno acha o seu estado, e os 27 aparecem", () => {
  const aneis = ATLAS.aneisPorUF(BRASIL_UF, municipios);
  assert.equal(aneis.length, BRASIL_UF.length);
  assert.equal(new Set(aneis.map((a) => a.uf)).size, 27);
  assert.equal(aneis[0].uf, "AM"); // do maior ao menor
  const pos = (uf) => aneis.findIndex((a) => a.uf === uf);
  assert.ok(pos("DF") > pos("GO"), "o DF é desenhado por cima de Goiás");
});

test("a cor do município escurece com a população, dentro da cor do estado", () => {
  assert.equal(ATLAS.corMunicipio("MG", 5000), ATLAS.TONS[0][0]);
  assert.equal(ATLAS.corMunicipio("MG", 30000), ATLAS.TONS[0][1]);
  assert.equal(ATLAS.corMunicipio("SP", 100000), ATLAS.TONS[2][2]);
  assert.equal(ATLAS.corMunicipio("SP", 11000000), ATLAS.TONS[2][3]);
});
