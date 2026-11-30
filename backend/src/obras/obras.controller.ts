import {
  Body,
  Post,
  Req,
  UploadedFiles,
  UseInterceptors,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PermissaoGuard } from '../common/guards/permissao.guard';
import { ObrasService } from './obras.service';
import { UploadObraInterceptor } from '../arquivos/upload-obra.interceptor';
import type { UsuarioAutenticado } from '../common/guards/permissao.guard';
import { RegistrarObraDto } from './dto/registrar-obra.dto';
import {
  RegistroObraService,
  type UploadRegistro,
} from './registro-obra.service';

@Controller('obras')
export class ObrasController {
  constructor(
    private readonly obras: ObrasService,
    private readonly registro: RegistroObraService,
  ) {}

  @Post()
  @UseGuards(PermissaoGuard)
  @UseInterceptors(UploadObraInterceptor)
  registrar(
    @Body() dto: RegistrarObraDto,
    @Req() req: { usuario: UsuarioAutenticado },
    @UploadedFiles() arquivos?: UploadRegistro,
  ) {
    return this.registro.registrar(dto, req.usuario, arquivos ?? {});
  }

  @Get()
  listar(
    @Query('artistaId', new ParseUUIDPipe({ optional: true }))
    artistaId?: string,
    @Query('titulo') titulo?: string,
    @Query('status') status?: string,
  ) {
    return this.obras.listar(artistaId, titulo, status);
  }

  @Get(':id/imagem')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  imagem(@Param('id', ParseUUIDPipe) id: string) {
    return this.obras.imagem(id);
  }

  @Get(':id')
  detalhar(@Param('id', ParseUUIDPipe) id: string) {
    return this.obras.detalhar(id);
}
  @Delete(':id')
  @HttpCode(204)
  @UseGuards(PermissaoGuard)
  async excluir(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.obras.excluir(id);
  }
}