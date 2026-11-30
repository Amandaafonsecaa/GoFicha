// Um CSV de Operações usa vírgulas e pode trazer aspas, CRLF e campos multilinha.
export function lerCsv(texto: string, obrigatorios: readonly string[]) {
  const linhas: string[][] = []
  let linha: string[] = []
  let campo = ''
  let estado: 'inicio' | 'texto' | 'aspas' | 'fechado' = 'inicio'

  function finalizarCampo() {
    linha.push(campo.trim())
    campo = ''
    estado = 'inicio'
  }

  function finalizarLinha() {
    finalizarCampo()
    if (linha.length > 1 || linha[0]) linhas.push(linha)
    linha = []
  }

  texto = texto.replace(/^\uFEFF/, '')
  for (let i = 0; i < texto.length; i++) {
    const char = texto[i]
    if (estado === 'aspas') {
      if (char === '"' && texto[i + 1] === '"') {
        campo += '"'
        i++
      } else if (char === '"') {
        estado = 'fechado'
      } else {
        campo += char
      }
    } else if (char === ',') {
      finalizarCampo()
      estado = 'inicio'
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && texto[i + 1] === '\n') i++
      finalizarLinha()
      estado = 'inicio'
    } else if (char === '"' && estado === 'inicio') {
      estado = 'aspas'
    } else {
      if (char === '"' || estado === 'fechado') throw new Error('Aspas inválidas no CSV')
      campo += char
      estado = 'texto'
    }
  }
  if (estado === 'aspas') throw new Error('Campo CSV com aspas abertas')
  finalizarLinha()
  const cabecalho = linhas.shift()
  if (
    !cabecalho ||
    new Set(cabecalho).size !== cabecalho.length ||
    !obrigatorios.every(coluna => cabecalho.includes(coluna))
  ) {
    throw new Error('Cabeçalho CSV inválido')
  }
  return linhas.map((valores, i) => {
    if (valores.length !== cabecalho.length) throw new Error(`Registro ${i + 2}: número incorreto de campos`)
    return Object.fromEntries(cabecalho.map((coluna, j) => [coluna, valores[j]]))
  })
}
