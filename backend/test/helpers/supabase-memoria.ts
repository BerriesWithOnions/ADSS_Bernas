/**
 * Banco falso em memoria que imita o trecho do supabase-js usado pelo backend
 * (from/select/insert/update/eq/is/ilike/order/limit/maybeSingle/single).
 *
 * Por que nao usar o Supabase de verdade nos testes de integracao?
 *  - evento_auditoria e imutavel (AT-62): cada teste deixaria linhas para sempre;
 *  - os testes ficam rapidos, repetiveis e rodam sem .env nem internet.
 */
type Linha = Record<string, any>;
type Erro = { message: string; code?: string } | null;

export interface OpcoesFake {
  /** Tabelas que devem responder com erro de banco (simula queda/falha). */
  falharEm?: string[];
  /**
   * Colunas UNIQUE por tabela, ex.: { obra: ['hash_conteudo'] }.
   * Violacao devolve o erro 23505, como o Postgres (usado no 409 da RN-005).
   */
  unicos?: Record<string, string[]>;
}

export function criarSupabaseEmMemoria(
  dadosIniciais: Record<string, Linha[]> = {},
  opcoes: OpcoesFake = {},
) {
  const tabelas: Record<string, Linha[]> = {};
  for (const [nome, linhas] of Object.entries(dadosIniciais)) {
    tabelas[nome] = linhas.map((l) => ({ ...l }));
  }
  const tabela = (nome: string): Linha[] => (tabelas[nome] ??= []);

  const regexIlike = (padrao: string) => {
    // converte o padrao do ILIKE (%) em regex; "\%" e "\_" sao literais
    const corpo = padrao
      .split(/(\\.|%)/)
      .map((parte) => {
        if (parte === '%') return '.*';
        if (parte.startsWith('\\')) return escapar(parte[1]);
        return escapar(parte);
      })
      .join('');
    return new RegExp(`^${corpo}$`, 'i');
  };
  const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function from(nome: string) {
    let op: 'select' | 'insert' | 'update' = 'select';
    let payload: any;
    let colunas = '*';
    const filtros: Array<(l: Linha) => boolean> = [];
    const ordens: Array<{ col: string; asc: boolean }> = [];
    let limite: number | undefined;

    const executar = (): { data: any; error: Erro } => {
      if (opcoes.falharEm?.includes(nome)) {
        return { data: null, error: { message: 'falha simulada do banco' } };
      }

      if (op === 'insert') {
        const novas = (Array.isArray(payload) ? payload : [payload]).map(
          (p: Linha) => ({
            id: p.id ?? crypto.randomUUID(),
            criado_em: new Date().toISOString(),
            ...p,
          }),
        );
        if (novas.some((n: Linha) => viola(n))) return erroUnico();
        tabela(nome).push(...novas);
        return { data: novas, error: null };
      }

      let alvo = tabela(nome).filter((l) => filtros.every((f) => f(l)));

      if (op === 'update') {
        // valida antes de alterar: se violar, nada e gravado (como no Postgres)
        if (alvo.some((l) => viola({ ...l, ...payload }, l))) return erroUnico();
        alvo.forEach((l) => Object.assign(l, payload));
      }

      alvo = [...alvo].sort((a, b) => {
        for (const { col, asc } of ordens) {
          if (a[col] === b[col]) continue;
          const r = a[col] > b[col] ? 1 : -1;
          return asc ? r : -r;
        }
        return 0;
      });

      if (limite !== undefined) alvo = alvo.slice(0, limite);

      return { data: alvo.map((l) => projetar(l)), error: null };
    };

    const viola = (candidata: Linha, propria?: Linha): boolean =>
      (opcoes.unicos?.[nome] ?? []).some(
        (col) =>
          candidata[col] != null &&
          tabela(nome).some((l) => l !== propria && l[col] === candidata[col]),
      );

    const erroUnico = (): { data: null; error: Erro } => ({
      data: null,
      error: {
        code: '23505',
        message: 'duplicate key value violates unique constraint',
      },
    });

    // Imita a sintaxe de relacoes do PostgREST usada em ObrasService.detalhar
    const projetar = (l: Linha): Linha => {
      const saida: Linha = { ...l };
      if (colunas.includes('arquivos:arquivo_obra')) {
        saida.arquivos = tabela('arquivo_obra').filter((a) => a.obra_id === l.id);
      }
      if (colunas.includes('eventos:evento_auditoria')) {
        saida.eventos = tabela('evento_auditoria').filter((e) => e.obra_id === l.id);
      }
      if (op === 'update' && colunas === 'id') return { id: l.id };
      return saida;
    };

    const unico = (exigir: boolean) => {
      const { data, error } = executar();
      if (error) return { data: null, error };
      const linha = (data as Linha[])[0] ?? null;
      if (!linha && exigir) {
        return { data: null, error: { message: 'Nenhuma linha', code: 'PGRST116' } };
      }
      return { data: linha, error: null };
    };

    const builder: any = {
      select(cols = '*') {
        colunas = cols;
        return builder;
      },
      insert(p: unknown) {
        op = 'insert';
        payload = p;
        return builder;
      },
      update(p: unknown) {
        op = 'update';
        payload = p;
        return builder;
      },
      eq(col: string, valor: unknown) {
        filtros.push((l) => l[col] === valor);
        return builder;
      },
      is(col: string, valor: unknown) {
        filtros.push((l) => (valor === null ? l[col] == null : l[col] === valor));
        return builder;
      },
      ilike(col: string, padrao: string) {
        const r = regexIlike(padrao);
        filtros.push((l) => typeof l[col] === 'string' && r.test(l[col]));
        return builder;
      },
      order(col: string, o?: { ascending?: boolean }) {
        ordens.push({ col, asc: o?.ascending ?? true });
        return builder;
      },
      limit(n: number) {
        limite = n;
        return builder;
      },
      maybeSingle: async () => unico(false),
      single: async () => unico(true),
      then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) {
        return Promise.resolve(executar()).then(res, rej);
      },
    };
    return builder;
  }
  const arquivosStorage = new Map<string, Buffer>();

  const storage = {
    from(bucket: string) {
      return {
        async upload(caminho: string, buffer: Buffer) {
          const chave = `${bucket}/${caminho}`;

          if (arquivosStorage.has(chave)) {
            return {
              data: null,
              error: { message: 'Arquivo já existente' },
            };
          }

          arquivosStorage.set(chave, Buffer.from(buffer));

          return {
            data: { path: caminho },
            error: null,
          };
        },

        async remove(caminhos: string[]) {
          for (const caminho of caminhos) {
            arquivosStorage.delete(`${bucket}/${caminho}`);
          }

          return {
            data: [],
            error: null,
          };
        },
      };
    },
  };
  
  async function rpc(
  nome: string,
  params: {
    p_obra: Linha;
    p_arquivos: Linha[];
  },
) {
  if (nome !== 'registrar_obra_uc03') {
    return {
      data: null,
      error: {
        code: '42883',
        message: 'Função inexistente',
      },
    };
  }

  const obra = params.p_obra;
  const arquivos = params.p_arquivos;

  if (
    tabela('obra').some(
      (o) => o.hash_conteudo === obra.hash_conteudo,
    )
  ) {
    return {
      data: null,
      error: {
        code: '23505',
        message: 'hash_conteudo duplicado',
      },
    };
  }

  const protocolo = `TESTE-${crypto.randomUUID()}`;
  const agora = new Date().toISOString();

  const falha = [
    'obra',
    'arquivo_obra',
    'evento_auditoria',
  ].some((nome) => opcoes.falharEm?.includes(nome));

  if (falha) {
    return {
      data: null,
      error: {
        code: 'XX000',
        message: 'Falha simulada de persistência',
      },
    };
  }

  tabela('obra').push({
    ...obra,
    protocolo,
    status: 'PENDENTE',
    excluida_em: null,
    criado_em: agora,
    atualizado_em: agora,
  });

  tabela('arquivo_obra').push(
    ...arquivos.map((arquivo) => ({
      ...arquivo,
      id: crypto.randomUUID(),
      criado_em: agora,
    })),
  );

  tabela('evento_auditoria').push({
    id: crypto.randomUUID(),
    obra_id: obra.id,
    usuario_id: obra.registrado_por,
    acao: 'REGISTRAR',
    criado_em: agora,
    detalhes: {},
  });

  return {
    data: protocolo,
    error: null,
  };
}

  return {
  service: {
    client: {
      from,
      rpc,
      storage,
    },
  } as any,

  tabelas,
  arquivosStorage,
};
}
