import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import {
  ArquivosService,
  ResultadoIncertoException,
} from '../arquivos/arquivos.service';
import type { ArquivoRecebido } from '../arquivos/arquivos.types';
import type { UsuarioAutenticado } from '../common/guards/permissao.guard';
import { HashService } from '../hash/hash.service';
import { SupabaseService } from '../supabase/supabase.service';
import { RegistrarObraDto } from './dto/registrar-obra.dto';
import { montarPayloadHash } from './obra-hash';
import { tratarErroRegistro } from './obras-errors';
import { SemelhancaService } from './semelhanca.service';
import { TitularidadeService } from './titularidade.service';

export interface UploadRegistro {
  imagens?: ArquivoRecebido[];
  provaTitularidade?: ArquivoRecebido[];
}

@Injectable()
export class RegistroObraService {
  constructor(
    private readonly arquivos: ArquivosService,
    private readonly titularidade: TitularidadeService,
    private readonly semelhanca: SemelhancaService,
    private readonly hash: HashService,
    private readonly banco: SupabaseService,
  ) {}

  async registrar(
    dto: RegistrarObraDto,
    ator: UsuarioAutenticado,
    upload: UploadRegistro,
  ) {
    const anexos = this.arquivos.prepararArquivos(
      upload.imagens,
      upload.provaTitularidade?.[0],
    );

    await this.titularidade.validar(ator, dto, upload.provaTitularidade);

    for (const medida of [dto.alturaCm, dto.larguraCm, dto.profundidadeCm]) {
      if (medida >= 1e8 || Number(medida.toFixed(2)) !== medida) {
        throw new BadRequestException(
          'Dimensão fora da precisão permitida (8 inteiros e 2 decimais).',
        );
      }
    }

    const dados = {
      ...dto,
      titulo: dto.titulo.trim(),
      tecnica: dto.tecnica.trim(),
      artistaId: dto.artistaId.toLowerCase(),
      titularId: dto.titularId.toLowerCase(),
    };

    const hashRegistro = this.hash.gerarHashJson(
      montarPayloadHash(dados, this.arquivos.hashesOrdenados(anexos)),
    );

    const artista = await this.banco.client
      .from('usuario')
      .select('nome')
      .eq('id', dados.artistaId)
      .single();

    if (artista.error || !artista.data) {
      throw new InternalServerErrorException('Falha ao consultar artista.');
    }

    const semelhantes = await this.semelhanca.buscarSemelhantes(
      artista.data.nome,
      dados.titulo,
    );

    const id = randomUUID();

    const obra = {
      id,
      titulo: dados.titulo,
      artista: artista.data.nome,
      artista_id: dados.artistaId,
      titular_id: dados.titularId,
      registrado_por: ator.id,
      tecnica: dados.tecnica,
      altura_cm: dados.alturaCm,
      largura_cm: dados.larguraCm,
      profundidade_cm: dados.profundidadeCm,
      data_criacao: dados.dataCriacao,
      hash_conteudo: hashRegistro,
    };

    return this.arquivos.comUpload(id, anexos, async (linhas) => {
      const erroDeComunicacao = () =>
        new ResultadoIncertoException(
          `Falha de comunicação. Consulte a obra ${id} antes de repetir o cadastro.`,
        );

      const resposta = await Promise.resolve(
        this.banco.client.rpc('registrar_obra_uc03', {
          p_obra: obra,
          p_arquivos: linhas,
        }),
      ).catch(() => {
        throw erroDeComunicacao();
      });

      const { data, error } = resposta;

      if (error && !error.code) {
        throw erroDeComunicacao();
      }

      tratarErroRegistro(error);

      return {
        id,
        protocolo: data,
        hashRegistro,
        status: 'PENDENTE',
        alertas: semelhantes.length
          ? [{ tipo: 'SEMELHANCA', obrasSemelhantes: semelhantes }]
          : [],
      };
    });
  }
}