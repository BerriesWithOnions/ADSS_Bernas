type Linha = Record<string, any>;
type Erro = { message: string; code?: string } | null;

export interface OpcoesFake {
  falharEm?: string[];
}

/** Fake simples do supabase-js para testes HTTP sem .env, internet ou banco real. */
export function criarSupabaseEmMemoria(
  dadosIniciais: Record<string, Linha[]> = {},
  opcoes: OpcoesFake = {},
) {
  const tabelas: Record<string, Linha[]> = {};
  for (const [nome, linhas] of Object.entries(dadosIniciais)) {
    tabelas[nome] = linhas.map((linha) => ({ ...linha }));
  }
  const tabela = (nome: string): Linha[] => (tabelas[nome] ??= []);
  const escapar = (valor: string) => valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const regexIlike = (padrao: string) => {
    const corpo = padrao.split(/(\\.|%)/).map((parte) => {
      if (parte === '%') return '.*';
      if (parte.startsWith('\\')) return escapar(parte[1]);
      return escapar(parte);
    }).join('');
    return new RegExp(`^${corpo}$`, 'i');
  };

  function from(nome: string) {
    let operacao: 'select' | 'insert' | 'update' = 'select';
    let payload: any;
    let colunas = '*';
    const filtros: Array<(linha: Linha) => boolean> = [];
    const ordens: Array<{ coluna: string; asc: boolean }> = [];
    let limite: number | undefined;

    const projetar = (linha: Linha): Linha => {
      const saida: Linha = { ...linha };
      if (colunas.includes('arquivos:arquivo_obra')) {
        saida.arquivos = tabela('arquivo_obra').filter((arquivo) => arquivo.obra_id === linha.id);
      }
      if (colunas.includes('eventos:evento_auditoria')) {
        saida.eventos = tabela('evento_auditoria').filter((evento) => evento.obra_id === linha.id);
      }
      if (operacao === 'update' && colunas === 'id') return { id: linha.id };
      return saida;
    };

    const executar = (): { data: any; error: Erro } => {
      if (opcoes.falharEm?.includes(nome)) return { data: null, error: { message: 'falha simulada do banco' } };
      if (operacao === 'insert') {
        const novas = (Array.isArray(payload) ? payload : [payload]).map((linha: Linha) => ({
          id: linha.id ?? crypto.randomUUID(), criado_em: new Date().toISOString(), ...linha,
        }));
        tabela(nome).push(...novas);
        return { data: novas, error: null };
      }
      let alvo = tabela(nome).filter((linha) => filtros.every((filtro) => filtro(linha)));
      if (operacao === 'update') alvo.forEach((linha) => Object.assign(linha, payload));
      alvo = [...alvo].sort((a, b) => {
        for (const { coluna, asc } of ordens) {
          if (a[coluna] === b[coluna]) continue;
          const resultado = a[coluna] > b[coluna] ? 1 : -1;
          return asc ? resultado : -resultado;
        }
        return 0;
      });
      if (limite !== undefined) alvo = alvo.slice(0, limite);
      return { data: alvo.map(projetar), error: null };
    };

    const unico = (exigir: boolean) => {
      const { data, error } = executar();
      if (error) return { data: null, error };
      const linha = (data as Linha[])[0] ?? null;
      if (!linha && exigir) return { data: null, error: { message: 'Nenhuma linha', code: 'PGRST116' } };
      return { data: linha, error: null };
    };

    const builder: any = {
      select(selecao = '*') { colunas = selecao; return builder; },
      insert(dados: unknown) { operacao = 'insert'; payload = dados; return builder; },
      update(dados: unknown) { operacao = 'update'; payload = dados; return builder; },
      eq(coluna: string, valor: unknown) { filtros.push((linha) => linha[coluna] === valor); return builder; },
      is(coluna: string, valor: unknown) { filtros.push((linha) => valor === null ? linha[coluna] == null : linha[coluna] === valor); return builder; },
      ilike(coluna: string, padrao: string) { const regex = regexIlike(padrao); filtros.push((linha) => typeof linha[coluna] === 'string' && regex.test(linha[coluna])); return builder; },
      order(coluna: string, opcoesOrdem?: { ascending?: boolean }) { ordens.push({ coluna, asc: opcoesOrdem?.ascending ?? true }); return builder; },
      limit(quantidade: number) { limite = quantidade; return builder; },
      maybeSingle: async () => unico(false),
      single: async () => unico(true),
      then(resolve: (valor: unknown) => unknown, reject?: (erro: unknown) => unknown) { return Promise.resolve(executar()).then(resolve, reject); },
    };
    return builder;
  }

  return { service: { client: { from } } as any, tabelas };
}
