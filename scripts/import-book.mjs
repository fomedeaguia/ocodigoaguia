#!/usr/bin/env node
// Importa os capítulos extraídos do PDF para o armazenamento privado
// do Worker. O JSON com o texto completo fica fora do repositório
// público. Nunca commitar esse arquivo.
//
// Uso:
//   APP_BASE=https://ocodigoaguia.com.br \
//   APP_OWNER_SECRET=... \
//   node scripts/import-book.mjs /tmp/codigo-aguia-capitulos.json
import { readFile } from "node:fs/promises";

const base = process.env.APP_BASE;
const owner = process.env.APP_OWNER_SECRET;
const session = process.env.APP_SESSION;
const file = process.argv[2];
if (!base || (!owner && !session) || !file) {
  console.error("Informe APP_BASE, APP_OWNER_SECRET ou APP_SESSION do criador, e o arquivo JSON privado dos capítulos.");
  process.exit(1);
}
const data = JSON.parse(await readFile(file, "utf8"));
const chapters = Array.isArray(data.chapters) ? data.chapters : [];
if (chapters.length !== 12) {
  console.error(`Esperava 12 capítulos, vieram ${chapters.length}. Nada importado.`);
  process.exit(1);
}
let saved = 0;
for (const chapter of chapters) {
  const res = await fetch(`${base}/api/app/admin/book`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(owner ? { "x-owner-secret": owner } : {}), ...(session ? { "x-student-session": session } : {}) },
    body: JSON.stringify({ chapters: [chapter] }),
  });
  const result = await res.json().catch(() => ({}));
  if (!res.ok || result.saved !== 1) {
    console.error(`Capítulo ${chapter.number} falhou:`, res.status, result.error ?? result);
    process.exit(1);
  }
  saved += 1;
  console.log(`OK capítulo ${chapter.number} importado para o armazenamento privado`);
}
console.log(`Pronto: ${saved} capítulos no armazenamento privado do Worker.`);
