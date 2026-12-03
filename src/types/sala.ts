import type { CategoriaPergunta } from './game';

export type FaseSala = 'lobby' | 'pergunta' | 'revelacao' | 'desempate' | 'resultado';

export interface ParticipanteSala {
  id: string;
  nome: string;
  avatarId: string;
  pontos: number;
  acertos: number;
  erros: number;
  conectado: boolean;
  ehAnfitriao?: boolean;
}

export interface AlternativaPublica {
  id: string;
  pessoaId: string;
  nomePessoa: string;
  avatarId: string;
}

export interface PerguntaPublica {
  indice: number;
  totalPerguntas: number;
  texto: string;
  categoria: CategoriaPergunta;
  alternativas: AlternativaPublica[];
}

export interface RevelacaoSala {
  alternativaCorretaId: string;
  pessoaCorretaId: string;
  nomeCorreto: string;
  avatarCorretoId: string;
  votosPorAlternativa: Record<string, string[]>;
  acertadoresIds: string[];
  fotosPorPessoaId: Record<string, string>;
}

export interface DesempateSala {
  rodadaNumero: number;
  perguntaTexto: string;
  finalistasIds: string[];
}

export interface EstadoSalaPublico {
  codigoSala: string;
  tituloJogo: string;
  fase: FaseSala;
  participantes: ParticipanteSala[];
  perguntaAtual?: PerguntaPublica;
  revelacao?: RevelacaoSala;
  desempate?: DesempateSala;
  vencedorId?: string;
  jaVotaramIds: string[];
  atualizadoEm: number;
}

export type MensagemParaHost =
  | {
      tipo: 'ENTRAR';
      participanteId: string;
      nome: string;
      avatarId: string;
    }
  | {
      tipo: 'VOTAR';
      participanteId: string;
      perguntaIndice: number;
      alternativaId: string;
    }
  | {
      tipo: 'SAIR';
      participanteId: string;
    };

export type MensagemParaParticipante = {
  tipo: 'ESTADO_SALA';
  estado: EstadoSalaPublico;
  meusPalpites: Record<number, string>;
};
