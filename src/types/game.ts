export interface AvatarItem {
  id: string;
  nome: string;
  caminho: string;
  corDestaque: string;
  expressao: string;
}

export type CategoriaPergunta = 'Natal' | 'Réveillon' | 'Histórias da família';

export interface PerguntaBanco {
  id: string;
  texto: string;
  categoria: CategoriaPergunta;
}

export interface Pessoa {
  id: string;
  nome: string;
  avatarId: string;
  fotoId?: string;
}

export interface Alternativa {
  id: string;
  pessoaId: string;
  avatarIdOpcional?: string;
}

export interface Pergunta {
  id: string;
  origemBancoId?: string;
  texto: string;
  categoria: CategoriaPergunta;
  alternativas: Alternativa[];
  alternativaCorretaId: string;
}

export interface Jogo {
  id: string;
  titulo: string;
  pessoas: Pessoa[];
  perguntas: Pergunta[];
  atualizadoEm: number;
}

export interface Jogador {
  id: string;
  nome: string;
}

export interface TurnoPartida {
  indice: number;
  jogadorId: string;
  perguntaId: string;
}

export interface PalpiteConfirmado {
  turnoIndice: number;
  jogadorId: string;
  perguntaId: string;
  alternativaId: string;
  pessoaEscolhidaId: string;
  correta: boolean;
  confirmadoEm: number;
}

export interface DesempateRodada {
  rodadaNumero: number;
  perguntaTexto: string;
  perguntaIdReserva?: string;
  finalistasIds: string[];
  acertadoresIds: string[];
  concluida: boolean;
}

export interface SituacaoDesempate {
  ativo: boolean;
  finalistasIds: string[];
  rodadas: DesempateRodada[];
  vencedorId?: string;
}

export interface Partida {
  id: string;
  jogoId: string;
  tituloJogo: string;
  pessoas: Pessoa[];
  perguntas: Pergunta[];
  perguntasReserva: Pergunta[];
  jogadores: Jogador[];
  turnos: TurnoPartida[];
  palpites: Record<number, PalpiteConfirmado>;
  turnoAtualIndice: number;
  desempate?: SituacaoDesempate;
  encerrada: boolean;
  vencedorId?: string;
  criadaEm: number;
  atualizadaEm: number;
}

export interface FotoArmazenada {
  id: string;
  blob: Blob;
  mimeType: string;
  largura: number;
  altura: number;
  atualizadaEm: number;
}
