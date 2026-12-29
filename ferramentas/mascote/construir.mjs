/* =====================================================================
   Constrói o que o site usa dos personagens 3D.

     npm run modelos            urubu.glb e mula.glb em assets/mascote/
     npm run modelos -- mula    só um deles
     npm run pacotes            visualizador da cabra e palco do urubu em
                                assets/js/mascote/ (os dois dividem o
                                mesmo three.js, baixado uma vez só)
   ===================================================================== */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, statSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, '../..');
const KB = (arq) => `${(statSync(arq).size / 1024).toFixed(0)} KB`;

/* `qualidade`: detalhe com que ele é esculpido; `si`: fração de triângulos que fica depois de simplificar */
const PERSONAGENS = {
  urubu: { qualidade: 1, si: 0.36 },
  mula: { qualidade: 1, si: 0.36 },
};

async function modelos(nomes) {
  const pasta = mkdtempSync(join(tmpdir(), 'mascote-'));
  try {
    const gerador = join(pasta, 'gerador.mjs');
    await build({ entryPoints: [join(AQUI, 'fonte/exportar.js')], bundle: true, format: 'esm', platform: 'node', outfile: gerador, logLevel: 'error' });
    const { gerar } = await import(pathToFileURL(gerador).href);
    for (const nome of nomes.length ? nomes : Object.keys(PERSONAGENS)) {
      const p = PERSONAGENS[nome]; if (!p) throw new Error(`Personagem desconhecido: ${nome}`);
      const bruto = join(pasta, `${nome}.glb`), pronto = join(RAIZ, 'assets/mascote', `${nome}.glb`);
      writeFileSync(bruto, Buffer.from(await gerar(nome, p)));
      /* -kn mantém os nós que o site anima; -ke mantém os dados (penas e medidas); -cc comprime (o palco já sabe abrir);
         -vpf posições sem escala escondida nos nós; -vc 12 cores escuras sem degraus; -sv -slb simplifica sem borrar cor nem abrir emenda */
      execFileSync(process.execPath, [join(AQUI, 'node_modules/gltfpack/cli.js'), '-i', bruto, '-o', pronto, '-kn', '-ke', '-cc', '-vpf', '-vc', '12', '-vn', '10', '-si', String(p.si), '-sv', '-slb'], { stdio: 'inherit' });
      console.log(`${nome}.glb: ${KB(bruto)} -> ${KB(pronto)}`);
    }
  } finally { rmSync(pasta, { recursive: true, force: true }); }
}

async function pacotes() {
  const saida = join(RAIZ, 'assets/js/mascote'), velho = /^comum-[A-Z0-9]+\.min\.js$/;
  for (const f of readdirSync(saida)) if (velho.test(f)) rmSync(join(saida, f));
  await build({
    entryPoints: { 'visualizador-3d.min': join(AQUI, 'fonte/visualizador-3d.js'), 'palco-3d.min': join(AQUI, 'fonte/palco-3d.js') },
    outdir: saida, bundle: true, splitting: true, chunkNames: 'comum-[hash].min', format: 'esm', minify: true, target: 'es2020', legalComments: 'eof', logLevel: 'error',
    banner: { js: '/* Cabra da Peste Studios — personagens 3D (usa three.js, licença MIT). Gerado por ferramentas/mascote/construir.mjs: não edite aqui. */' },
  });
  for (const f of readdirSync(saida)) if (f.endsWith('.js')) console.log(`${f}: ${KB(join(saida, f))}`);
}

const [oque, ...resto] = process.argv.slice(2);
if (oque === 'modelos') await modelos(resto);
else if (oque === 'pacotes') await pacotes();
else { console.error('Use: node construir.mjs modelos [urubu] [mula]   ou   node construir.mjs pacotes'); process.exit(1); }
