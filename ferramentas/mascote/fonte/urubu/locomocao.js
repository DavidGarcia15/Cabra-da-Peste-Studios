/* =====================================================================
   O URUBU — Locomoção
   ---------------------------------------------------------------------
   Parado, andando, correndo e voando. Os pés que estão no chão ficam
   presos no lugar do mundo (nada de escorregar): quem anda é o corpo, e
   cada pé dá o passo quando chega a vez dele.
   ===================================================================== */
import { TAU, clamp, mix, suave, frac, curva } from '../comum/ritmo.js';

/** Quanto ele se vira para andar, correr e voar de lado (em 3/4, para o rosto aparecer) */
export const FRENTE = { andar: 0.92, correr: 1.08, voar: 1.05 };
const LADOS = [['E', 1, 0], ['D', -1, 0.5]];

/** Altura da asa ao longo de uma batida (0…1): desce depressa, sobe devagar */
function batida(u) {
  const desce = 0.42;
  if (u < desce) { const s = u / desce; return { alt: mix(1, -1, curva.seno(s)), vel: -Math.sin(Math.PI * s), desce: Math.sin(Math.PI * s), sobe: 0 }; }
  const s = (u - desce) / (1 - desce);
  return { alt: mix(-1, 1, curva.seno(s)), vel: Math.sin(Math.PI * s) * 0.72, desce: 0, sobe: Math.sin(Math.PI * s) };
}

export function locomover(a, p, dt) {
  const o = a.ordem;
  let querAndar = 0, querCorrer = 0, querVoar = 0;

  /* ---------- deslocamento ---------- */
  if (o && o.tipo === 'andar') {
    const falta = o.x - a.x, s = Math.sign(falta) || 1, dist = Math.abs(falta);
    if (o.patina > 0) o.patina -= dt;
    const parado = o.patina > 0, freio = o.frear ? Math.sqrt(2 * o.acel * 1.1 * dist) : Infinity, alvo = parado ? 0 : s * Math.min(o.vel, freio); a.patina = parado ? Math.min(1, (a.patina || 0) + dt * 8) : 0;
    a.vx += clamp(alvo - a.vx, -o.acel * dt * 1.6, o.acel * dt * 1.6);
    a.direcaoAlvo = s * (o.correndo ? FRENTE.correr : FRENTE.andar);
    a.panico = mix(a.panico, o.panico, 1 - Math.exp(-8 * dt));
    const andou = a.vx * dt;
    if (parado) { a.vx *= Math.exp(-12 * dt); a.x += a.vx * dt; a.fase = frac(a.fase + dt * 6.2 * a.patina); if (Math.floor(a.t * 22) !== a._cavuca) { a._cavuca = Math.floor(a.t * 22); a.evento('poeira', { forca: 0.62, dir: -s, px: a.x - s * 0.3 }); } }
    else if (dist < 0.02 || Math.abs(andou) >= dist) { a.x = o.x; if (o.frear) a.vx *= 0.2; a.ordem = null; o.fim(true); } else a.x += andou;
    if (o.correndo) querCorrer = 1; else querAndar = 1;
  } else if (o && o.tipo === 'voar') {
    a.patina = 0; o.t += dt;
    if (o.t < 0) {                                                     // toma impulso: agacha com as asas no alto
      a.direcaoAlvo = Math.sign(o.x1 - o.x0 || 1) * mix(0.35, FRENTE.voar, clamp(Math.abs(o.x1 - o.x0) / 2.5, 0, 1));
      const u = 1 + o.t / 0.34, f = suave(0, 0.75, u);
      p.corpoY -= 0.26 * f; p.achata -= 0.15 * f; p.inclina += 0.3 * f; p.pescoco -= 0.25 * f; p.cabX -= 0.2 * f;
      a.impulso = f; querVoar = 0;
    } else {
      if (!o.desp) { o.desp = true; a.modo = 'ar'; a.bater = 0.02; a.peso.voar.d = 9; a.evento('decolou'); }
      const u = clamp(o.t / o.dur, 0, 1), fim = o.pousar;
      const ux = fim ? curva.sai(u) * 0.55 + curva.vaivem(u) * 0.45 : mix(u, curva.entra(u) * 0.35 + u * 0.65, 0.6);
      const x = mix(o.x0, o.x1, ux), y = mix(o.y0, o.y1, fim ? curva.vaivem(u) * 0.6 + curva.sai(u) * 0.4 : suave(0, 1, u)) + o.arco * Math.sin(Math.PI * Math.pow(u, 0.8));
      a.vx = (x - a.x) / dt; a.vy = (y - a.y) / dt; a.x = x; a.y = y;
      const perto = Math.abs(o.x1 - x);
      a.direcaoAlvo = Math.sign(o.x1 - o.x0 || 1) * (fim ? mix(0.3, FRENTE.voar, clamp(perto / 1.8, 0, 1)) * clamp(Math.abs(o.x1 - o.x0) / 1.2, 0.2, 1) : FRENTE.voar);
      a.freada = fim ? suave(0.66, 0.92, u) : 0;                        // pousando: corpo para trás, asas de paraquedas
      querVoar = 1;
      if (u >= 1) {
        a.ordem = null;
        if (fim) { a.modo = 'chao'; a.chao = o.y1; a.y = o.y1; a.empoleirado = o.agarrar; a.pousou = a.t; a.impacto = clamp(Math.abs(a.vy) * 0.25 + 0.55, 0.5, 1); a.vx = a.vy = 0; a.pes.E.novo = a.pes.D.novo = true; a.evento('pousou'); querVoar = 0; }
        o.fim(true);
      }
    }
  } else {
    a.patina = 0; a.vx *= Math.exp(-9 * dt); if (Math.abs(a.vx) < 0.02) a.vx = 0; a.x += a.vx * dt;
    a.panico *= Math.exp(-4 * dt);
    if (a.modo === 'ar') querVoar = 1;
  }
  if (!(o && o.tipo === 'voar' && o.t < 0)) a.impulso = (a.impulso || 0) * Math.exp(-14 * dt);
  if (a.modo !== 'ar') a.freada = (a.freada || 0) * Math.exp(-10 * dt);

  const vel = Math.max(Math.abs(a.vx), (a.patina || 0) * 4.4), W = a.peso;
  const wA = W.andar.ir(querAndar * clamp(vel / 0.5, 0, 1), dt), wC = W.correr.ir(querCorrer * clamp(vel / 1.6, 0, 1), dt), wV = W.voar.ir(querVoar, dt, a.modo === 'ar' ? 4 : 5);
  a.direcao.ir(a.direcaoAlvo, dt, wC > 0.5 ? 3 : 2.1);

  /* ---------- passada ---------- */
  const noChao = a.modo !== 'ar';
  const passo = mix(0.46, 0.98, clamp((vel - 1.4) / 4, 0, 1)), contato = mix(0.62, 0.34, clamp((vel - 1.4) / 3, 0, 1));
  if (noChao && vel > 0.12 && !a.patina) a.fase = frac(a.fase + (dt * vel) / (2 * passo));
  const f = a.fase, meio = contato / 2, ap = Math.cos(TAU * (f - meio)), sobe = Math.cos(2 * TAU * (f - meio)), anda = Math.sin(TAU * (f - meio));

  /* andar: gingado pesado de urubu, cabeça vai e fica */
  if (wA > 0.001) {
    const h = Math.sin(2 * TAU * (f - meio) + 0.6);
    p.corpoX += 0.085 * ap * wA; p.rola -= 0.13 * ap * wA; p.torce += 0.13 * anda * wA; p.corpoY += (0.03 * sobe - 0.02) * wA;
    p.inclina += (0.1 + 0.03 * h) * wA; p.pescoco += (0.05 + 0.13 * h) * wA; p.cabX += 0.05 * h * wA;
    p.cabZ += 0.05 * ap * wA; p.caudaY -= 0.3 * anda * wA; p.soltaE += (0.1 + 0.12 * ap) * wA; p.soltaD += (0.1 - 0.12 * ap) * wA;
  }
  /* correr: corpo para a frente, pescoço esticado, asas abanando */
  if (wC > 0.001) {
    const k = a.panico;
    p.corpoY += (-0.085 * sobe - 0.05) * wC; p.achata += -0.06 * sobe * wC; p.rola -= 0.09 * ap * wC; p.torce += 0.2 * anda * wC;
    p.inclina += (mix(0.42, 0.5, k) + 0.06 * sobe) * wC; p.pescoco += mix(0.3, 0.5, k) * wC; p.cabX += (0.06 * Math.sin(2 * TAU * f) - 0.12) * wC;
    p.caudaX -= 0.25 * wC; p.caudaAbre += 0.3 * wC; p.arrepio += 0.22 * k * wC; p.cabZ += 0.09 * ap * wC;
    for (const [L, , d] of LADOS) {
      const b = batida(frac(f * 2 + d * 0.7));
      p[`asa${L}`] = Math.max(p[`asa${L}`], mix(0.3, 0.86, k) * wC);
      p[`bate${L}`] += (mix(0.1, 0.42, k) + b.alt * mix(0.18, 0.62, k)) * wC; p[`cot${L}`] += (0.1 - b.sobe * 0.7 * k) * wC;
      p[`varre${L}`] += 0.35 * wC; p[`dobra${L}`] += -b.vel * 0.6 * wC; p[`vira${L}`] -= 0.35 * wC; p[`leque${L}`] += 0.1 * wC;
    }
    if (noChao && Math.floor(f * 4) !== a._abano) { a._abano = Math.floor(f * 4); if (k > 0.5 && a._abano % 2 === 0) a.evento('asa', { forca: 0.35 }); }
  }

  /* ---------- voo ---------- */
  const armar = suave(0, 1, a.impulso || 0);
  if (wV > 0.001 || armar > 0.01) {
    const freia = a.freada || 0, subindo = clamp(a.vy / 3, -1, 1);
    const freq = mix(mix(3.1, 4.6, clamp(subindo + 0.25, 0, 1)), 5.4, freia), u0 = a.bater;
    if (a.modo === 'ar') a.bater = frac(a.bater + dt * freq);
    if (a.modo === 'ar' && a.bater < u0) a.evento('asa', { forca: 0.7 + 0.3 * freia });
    const b = batida(a.bater), plana = clamp(-subindo - 0.2, 0, 0.75) * (1 - freia);
    const amp = mix(mix(0.82, 1.0, clamp(subindo, 0, 1)), 0.42, freia) * (1 - plana * 0.8), centro = mix(0.16, 0.62, freia) + plana * 0.2;
    p.corpoY += (-0.12 * b.alt * wV) * (1 - plana); p.soltos = Math.max(p.soltos, wV * (1 - 0.75 * suave(0.35, 1, freia)));
    p.inclina += mix(0.62, -0.42, freia) * wV - 0.06 * subindo * wV; p.pescoco += mix(0.28, 0.1, freia) * wV; p.achata += 0.06 * b.alt * wV;
    p.caudaAbre += mix(0.5, 0.95, freia) * wV; p.caudaX += (mix(-0.1, 0.55, freia) + 0.1 * b.vel) * wV;
    for (const [L] of LADOS) {
      const g = Math.max(wV, armar);
      p[`asa${L}`] = Math.max(p[`asa${L}`], suave(0, 0.8, g));
      p[`bate${L}`] += mix(centro + b.alt * amp, 1.02, armar) * g;
      p[`cot${L}`] += (0.12 * b.desce - 0.95 * b.sobe * (1 - plana) * (1 - freia * 0.6)) * wV + 0.15 * armar;
      p[`varre${L}`] += (0.26 * b.desce - 0.32 * b.sobe + 0.22 * freia) * wV;
      p[`vira${L}`] += (mix(-0.55, -0.2, freia) - 0.2 * b.sobe) * wV;
      p[`dobra${L}`] += (b.desce * 0.75 - b.sobe * 0.35 + plana * 0.35) * wV;
      p[`leque${L}`] += (0.3 * b.desce - 0.2 * b.sobe + 0.3 * freia) * wV;
    }
    if (freia > 0) { for (const [L, s] of LADOS) { p[`pe${L}x`] = s * 0.22; p[`pe${L}y`] = 0.02; p[`pe${L}z`] = 0.24 * freia; p[`pe${L}g`] = -0.5 * freia; } }
  }

  /* ---------- impacto do pouso ---------- */
  if (a.pousou !== undefined) {
    const t = a.t - a.pousou, k = a.impacto;
    if (t < 0.9) {
      const m = Math.exp(-7.5 * t) * Math.cos(t * 13) * k, abre = 1 - suave(0.12, 0.5, t);
      p.corpoY -= 0.24 * m; p.achata -= 0.15 * m; p.inclina += 0.3 * m; p.pescoco -= 0.2 * m; p.colar += 0.6 * Math.exp(-6 * t);
      for (const [L] of LADOS) { p[`asa${L}`] = Math.max(p[`asa${L}`], abre * 0.95); p[`bate${L}`] += abre * (0.75 - 0.9 * suave(0, 0.3, t)); p[`cot${L}`] -= abre * 0.4 * suave(0.05, 0.3, t); }
      p.arrepio += 0.3 * Math.exp(-5 * t);
    } else a.pousou = undefined;
  }
  p.agarra = Math.max(p.agarra, a.empoleirado * (noChao ? 1 : 0));

  pes(a, p, dt, { vel, passo, contato, wA, wC, noChao, f });
}

/* ---------- pés ---------- */
function pes(a, p, dt, { vel, passo, contato, wC, noChao, f }) {
  if (!noChao) return;                                                   // no ar quem manda é "soltos"
  const g = a.direcao.v, cg = Math.cos(g), sg = Math.sin(g), dir = a.patina ? Math.sign(a.direcaoAlvo) : Math.sign(a.vx);
  const ciclo = vel > 0.12 ? (2 * passo) / vel : 0, alcance = passo * contato;   // meia passada de contato
  const casa = (pe, x) => ({ x: x + pe.casa * cg + 0.02 * sg, z: -pe.casa * sg + 0.02 * cg });
  for (const [L, , d] of LADOS) {
    const pe = a.pes[L], outro = a.pes[L === 'E' ? 'D' : 'E'];
    if (pe.novo) { const c = casa(pe, a.x); pe.x = c.x; pe.z = c.z; pe.r = g + pe.casaR; pe.noAr = false; pe.y = 0; pe.g = 0; pe.novo = false; }
    if (a.patina) {                                                       // pernas em roda, sem sair do lugar
      const th = -TAU * (f + d), R = 0.4 * a.patina, c = casa(pe, a.x);
      pe.x = c.x + dir * R * 1.15 * Math.cos(th); pe.z = c.z; pe.r = g + pe.casaR; pe.y = Math.max(0, R * (0.5 + 0.95 * Math.sin(th))); pe.g = 0.55 - 0.85 * Math.cos(th); pe.dedo = 0.5;
      Object.assign(pe, { noAr: true, modo: 'fase', x0: pe.x, z0: pe.z, r0: pe.r, u: 0 });
    } else if (ciclo) {
      const fk = frac(f + d), querAr = fk >= contato;
      if (querAr && !pe.noAr) { pe.noAr = true; pe.modo = 'fase'; pe.x0 = pe.x; pe.z0 = pe.z; pe.r0 = pe.r; pe.u = 0; }
      if (pe.noAr && pe.modo === 'fase') {
        if (!querAr) { pe.noAr = false; const c = casa(pe, a.x); pe.x = c.x + dir * alcance * 0.92; pe.z = c.z; pe.r = g + pe.casaR; pe.y = 0; a.evento('passo', { forca: mix(0.35, 0.9, wC), px: pe.x }); }
        else {
          const u = (fk - contato) / (1 - contato), falta = (1 - fk) * ciclo, c = casa(pe, a.x + a.vx * falta);
          const ux = curva.seno(u); pe.u = u;
          pe.x = mix(pe.x0, c.x + dir * alcance * 0.92, ux); pe.z = mix(pe.z0, c.z, ux); pe.r = mix(pe.r0, g + pe.casaR, ux);
          pe.y = Math.sin(Math.PI * Math.pow(u, 0.85)) * mix(0.2, 0.46, wC);
          pe.g = mix(1.25, 1.5, wC) * Math.sin(Math.PI * clamp(u * 1.25, 0, 1)) * (1 - u) - 0.35 * suave(0.6, 0.95, u); pe.dedo = Math.sin(Math.PI * u);
        }
      }
    }
    if (pe.noAr && (pe.modo === 'tempo' || !ciclo)) {                      // passinho de ajuste
      if (pe.modo === 'fase') { pe.modo = 'tempo'; pe.x0 = pe.x; pe.z0 = pe.z; pe.r0 = pe.r; pe.y0 = pe.y; pe.u = 0; }
      pe.u = Math.min(1, pe.u + dt / 0.2); const c = casa(pe, a.x), u = curva.seno(pe.u);
      pe.x = mix(pe.x0, c.x, u); pe.z = mix(pe.z0, c.z, u); pe.r = mix(pe.r0, g + pe.casaR, u);
      pe.y = Math.max(Math.sin(Math.PI * pe.u) * 0.1, (pe.y0 || 0) * (1 - pe.u)); pe.g = 0.6 * Math.sin(Math.PI * pe.u) * (1 - pe.u); pe.dedo = Math.sin(Math.PI * pe.u) * 0.6;
      if (pe.u >= 1) { pe.noAr = false; pe.y = 0; pe.y0 = 0; pe.g = 0; pe.dedo = 0; a.evento('passo', { forca: 0.2, px: pe.x }); }
    } else if (!pe.noAr && !ciclo && !outro.noAr) {
      const c = casa(pe, a.x), erro = Math.hypot(c.x - pe.x, c.z - pe.z) + Math.abs(g + pe.casaR - pe.r) * 0.3;
      if (erro > 0.13) { pe.noAr = true; pe.modo = 'tempo'; pe.u = 0; pe.x0 = pe.x; pe.z0 = pe.z; pe.r0 = pe.r; pe.y0 = 0; }
    }
    // calcanhar levanta quando o pé fica para trás
    let ponta = pe.g, alto = pe.y;
    if (!pe.noAr && ciclo && !a.patina) { const atras = clamp((a.x - pe.x) * dir / Math.max(alcance, 0.1), 0, 1); ponta = 0.75 * atras * atras; alto = Math.sin(ponta) * 0.2; }
    // para o referencial do corpo
    const dx = pe.x - a.x, dz = pe.z;
    p[`pe${L}x`] = dx * cg - dz * sg; p[`pe${L}z`] = dx * sg + dz * cg; p[`pe${L}y`] = Math.max(alto, Math.sin(Math.max(0, ponta)) * 0.33); p[`pe${L}g`] = ponta; p[`pe${L}r`] = pe.r - g; p[`dedo${L}`] = pe.noAr ? pe.dedo : 0;
  }
}
