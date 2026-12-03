import Peer, { type DataConnection } from 'peerjs';
import type {
  EstadoSalaPublico,
  MensagemParaHost,
  MensagemParaParticipante,
} from '../types/sala';

const PEER_CONFIG = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
};

export function peerIdDaSala(codigoSala: string): string {
  const limpo = codigoSala.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `qef-sala-${limpo}`;
}

export type StatusConexaoSala = 'conectando' | 'conectado' | 'reconectando' | 'erro';

export interface HostRoomCallbacks {
  onStatusChange: (status: StatusConexaoSala, mensagem?: string) => void;
  onMensagemParticipante: (msg: MensagemParaHost, responder: () => void) => void;
  onParticipanteDesconectado: (participanteId: string) => void;
}

export class HostRoomTransport {
  private peer: Peer | null = null;
  private conexoes = new Map<DataConnection, string>();
  private destruido = false;
  private codigoSala: string;
  private callbacks: HostRoomCallbacks;

  constructor(codigoSala: string, callbacks: HostRoomCallbacks) {
    this.codigoSala = codigoSala;
    this.callbacks = callbacks;
    this.iniciar();
  }

  private iniciar() {
    this.callbacks.onStatusChange('conectando');
    const peer = new Peer(peerIdDaSala(this.codigoSala), PEER_CONFIG);
    this.peer = peer;

    peer.on('open', () => {
      if (this.destruido) return;
      this.callbacks.onStatusChange('conectado');
    });

    peer.on('connection', (conn) => {
      if (this.destruido) {
        conn.close();
        return;
      }

      conn.on('data', (raw) => {
        const msg = raw as MensagemParaHost;
        if (!msg || typeof msg !== 'object') return;
        if (msg.tipo === 'ENTRAR') {
          this.conexoes.set(conn, msg.participanteId);
        }
        this.callbacks.onMensagemParticipante(msg, () => {
          // Callback usado após atualizar estado
        });
      });

      conn.on('close', () => {
        const partId = this.conexoes.get(conn);
        this.conexoes.delete(conn);
        if (partId) {
          this.callbacks.onParticipanteDesconectado(partId);
        }
      });

      conn.on('error', () => {
        const partId = this.conexoes.get(conn);
        this.conexoes.delete(conn);
        if (partId) {
          this.callbacks.onParticipanteDesconectado(partId);
        }
      });
    });

    peer.on('disconnected', () => {
      if (this.destruido) return;
      this.callbacks.onStatusChange('reconectando', 'Reconectando sinal da sala...');
      try {
        peer.reconnect();
      } catch {
        // aguarda próxima tentativa
      }
    });

    peer.on('error', (err) => {
      if (this.destruido) return;
      const tipo = (err as { type?: string })?.type;
      if (tipo === 'unavailable-id') {
        this.callbacks.onStatusChange(
          'erro',
          'Este código de sala já estava em uso. Reabra a sala para gerar outro código.'
        );
      } else {
        this.callbacks.onStatusChange(
          'erro',
          'Falha de conexão com a rede da sala. Verifique sua internet e tente novamente.'
        );
      }
    });
  }

  broadcast(
    estado: EstadoSalaPublico,
    votosPorPergunta: Record<number, Record<string, string>>
  ) {
    for (const [conn, partId] of this.conexoes.entries()) {
      if (!conn.open) continue;
      const meusPalpites: Record<number, string> = {};
      for (const [idxStr, mapa] of Object.entries(votosPorPergunta)) {
        const idx = Number(idxStr);
        if (mapa[partId]) {
          meusPalpites[idx] = mapa[partId];
        }
      }
      const payload: MensagemParaParticipante = {
        tipo: 'ESTADO_SALA',
        estado,
        meusPalpites,
      };
      try {
        conn.send(payload);
      } catch {
        // ignora conexão em encerramento
      }
    }
  }

  destruir() {
    this.destruido = true;
    for (const conn of this.conexoes.keys()) {
      try {
        conn.close();
      } catch {
        // ignora
      }
    }
    this.conexoes.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignora
      }
      this.peer = null;
    }
  }
}

export interface ParticipanteRoomCallbacks {
  onStatusChange: (status: StatusConexaoSala, mensagem?: string) => void;
  onEstadoRecebido: (
    estado: EstadoSalaPublico,
    meusPalpites: Record<number, string>
  ) => void;
}

export class ParticipanteRoomTransport {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private destruido = false;
  private codigoSala: string;
  private perfil: { participanteId: string; nome: string; avatarId: string };
  private callbacks: ParticipanteRoomCallbacks;

  constructor(
    codigoSala: string,
    perfil: { participanteId: string; nome: string; avatarId: string },
    callbacks: ParticipanteRoomCallbacks
  ) {
    this.codigoSala = codigoSala;
    this.perfil = perfil;
    this.callbacks = callbacks;
    this.iniciar();
  }

  private iniciar() {
    this.callbacks.onStatusChange('conectando', 'Entrando na sala da família...');
    const peer = new Peer(PEER_CONFIG);
    this.peer = peer;

    peer.on('open', () => {
      if (this.destruido) return;
      this.conectarAoHost();
    });

    peer.on('disconnected', () => {
      if (this.destruido) return;
      this.callbacks.onStatusChange('reconectando', 'Reconectando...');
      try {
        peer.reconnect();
      } catch {
        // ignora
      }
    });

    peer.on('error', (err) => {
      if (this.destruido) return;
      const tipo = (err as { type?: string })?.type;
      if (tipo === 'peer-unavailable') {
        this.callbacks.onStatusChange(
          'erro',
          `Sala "${this.codigoSala}" não encontrada. Confira o código ou peça ao anfitrião para manter a sala aberta.`
        );
      } else {
        this.callbacks.onStatusChange(
          'erro',
          'Não foi possível conectar à sala. Verifique se ambos os celulares têm internet.'
        );
      }
    });
  }

  private conectarAoHost() {
    if (!this.peer || this.destruido) return;
    const conn = this.peer.connect(peerIdDaSala(this.codigoSala), {
      reliable: true,
    });
    this.conn = conn;

    conn.on('open', () => {
      if (this.destruido) return;
      this.callbacks.onStatusChange('conectado');
      this.enviar({
        tipo: 'ENTRAR',
        participanteId: this.perfil.participanteId,
        nome: this.perfil.nome,
        avatarId: this.perfil.avatarId,
      });
    });

    conn.on('data', (raw) => {
      const msg = raw as MensagemParaParticipante;
      if (msg?.tipo === 'ESTADO_SALA') {
        this.callbacks.onEstadoRecebido(msg.estado, msg.meusPalpites ?? {});
      }
    });

    conn.on('close', () => {
      if (this.destruido) return;
      this.callbacks.onStatusChange(
        'reconectando',
        'Conexão com o anfitrião foi fechada. Tentando reconectar...'
      );
    });

    conn.on('error', () => {
      if (this.destruido) return;
      this.callbacks.onStatusChange(
        'erro',
        'Conexão perdida com o anfitrião.'
      );
    });
  }

  enviar(msg: MensagemParaHost) {
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    }
  }

  reconectar() {
    if (this.destruido) return;
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignora
      }
    }
    if (this.peer && !this.peer.destroyed) {
      this.conectarAoHost();
    } else {
      this.iniciar();
    }
  }

  destruir() {
    this.destruido = true;
    if (this.conn) {
      try {
        this.enviar({ tipo: 'SAIR', participanteId: this.perfil.participanteId });
        this.conn.close();
      } catch {
        // ignora
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignora
      }
      this.peer = null;
    }
  }
}
