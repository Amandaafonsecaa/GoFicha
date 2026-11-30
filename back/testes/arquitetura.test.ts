import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const raiz = path.resolve(import.meta.dirname, '../..')

type Importacao = { arquivo: string; especificador: string; texto: string }

const padraoImportacao =
  /(?:\b(?:import|export)\s+(?:type\s+)?[^'";]*?\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\1/g

function listarArquivos(diretorio: string): string[] {
  const absoluto = path.join(raiz, diretorio)
  try {
    return readdirSync(absoluto, { recursive: true, withFileTypes: true })
      .filter(entrada => entrada.isFile() && /\.(ts|tsx)$/.test(entrada.name))
      .map(entrada => path.join(diretorio, path.relative(absoluto, path.join(entrada.parentPath, entrada.name))))
  } catch (erro) {
    // Só "pasta inexistente" vira lista vazia; o guarda em `violacoes` acusa a ausência.
    if ((erro as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw erro
  }
}

function importacoesDe(arquivo: string): Importacao[] {
  const fonte = readFileSync(path.join(raiz, arquivo), 'utf8')
  return [...fonte.matchAll(padraoImportacao)].map(m => ({
    arquivo,
    especificador: m[2],
    texto: m[0],
  }))
}

// Caminho do destino relativo à raiz do repositório, ou null para pacotes externos.
function destinoNaRaiz(imp: Importacao): string | null {
  const { arquivo, especificador } = imp
  if (especificador.startsWith('#back/')) return especificador.slice(1)
  if (especificador.startsWith('#front/')) return especificador.slice(1)
  if (especificador.startsWith('.')) {
    return path
      .relative(raiz, path.resolve(raiz, path.dirname(arquivo), especificador))
      .split(path.sep)
      .join('/')
  }
  return null
}

function camadaDoBack(destino: string | null): string | null {
  const partes = destino?.split('/') ?? []
  return partes[0] === 'back' && partes[1] ? partes[1] : null
}

function violacoes(
  diretorios: string[],
  proibido: (imp: Importacao, camada: string | null, destino: string | null) => boolean,
  { algumVazioPermitido = false }: { algumVazioPermitido?: boolean } = {},
): string[] {
  // Guarda contra regra vacuosa: pasta renomeada/movida não pode passar em silêncio.
  const porDiretorio = diretorios.map(diretorio => ({ diretorio, arquivos: listarArquivos(diretorio) }))
  if (algumVazioPermitido) {
    assert.ok(
      porDiretorio.some(d => d.arquivos.length > 0),
      `nenhum arquivo .ts/.tsx encontrado em ${diretorios.join(', ')}`,
    )
  } else {
    for (const { diretorio, arquivos } of porDiretorio) {
      assert.ok(arquivos.length > 0, `nenhum arquivo .ts/.tsx encontrado em ${diretorio}`)
    }
  }
  return porDiretorio
    .flatMap(d => d.arquivos)
    .flatMap(importacoesDe)
    .filter(imp => {
      const destino = destinoNaRaiz(imp)
      return proibido(imp, camadaDoBack(destino), destino)
    })
    .map(imp => `${imp.arquivo} → ${imp.especificador}`)
}

function textoSemImports(arquivo: string, termo: string): string[] {
  return readFileSync(path.join(raiz, arquivo), 'utf8').includes(termo) ? [`${arquivo} → ${termo}`] : []
}

const ehNode = (imp: Importacao) => imp.especificador.startsWith('node:')

test('domínio não depende de outras camadas nem de Node', () => {
  const erros = violacoes(
    ['back/dominio'],
    (imp, camada) =>
      ehNode(imp) ||
      imp.especificador === 'next' ||
      imp.especificador.startsWith('next/') ||
      imp.especificador === 'react' ||
      (camada !== null && camada !== 'dominio'),
  )
  const env = listarArquivos('back/dominio').flatMap(a => textoSemImports(a, 'process.env'))
  assert.deepEqual([...erros, ...env], [])
})

test('aplicação depende só do domínio e de si mesma', () => {
  const erros = violacoes(
    ['back/aplicacao'],
    (imp, camada) =>
      ehNode(imp) ||
      imp.especificador === 'next' ||
      imp.especificador.startsWith('next/') ||
      (camada !== null && camada !== 'dominio' && camada !== 'aplicacao'),
  )
  const env = listarArquivos('back/aplicacao').flatMap(a => textoSemImports(a, 'process.env'))
  assert.deepEqual([...erros, ...env], [])
})

test('infraestrutura não depende da interface', () => {
  const erros = violacoes(['back/infraestrutura'], (_imp, camada) => camada === 'interface')
  assert.deepEqual(erros, [])
})

test('rotas do Next importam só a interface do back', () => {
  const erros = violacoes(['app'], (_imp, camada) => camada !== null && camada !== 'interface')
  assert.deepEqual(erros, [])
})

test('front importa do back só tipos dos contratos', () => {
  // Até a Task 8 mover o código, o front ainda vive em components/ e lib/front/.
  const erros = violacoes(
    ['front', 'components', 'lib/front'],
    (imp, _camada, destino) => {
      if (!destino?.startsWith('back/')) return false
      const soTipo = /^import\s+type\s/.test(imp.texto)
      return !(destino === 'back/aplicacao/contratos.ts' && soTipo)
    },
    { algumVazioPermitido: true },
  )
  assert.deepEqual(erros, [])
})
