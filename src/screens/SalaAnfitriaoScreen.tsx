import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  Eye,
  LogOut,
  Play,
  QrCode,
  RotateCcw,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { AvatarItem, Jogo } from '../types/game';
import type { MensagemParaHost } from '../types/sala';
import {
  avancarSala,
  criarSalaHost,
  gerarCodigoSala,
  iniciarRodadaSala,
  marcarParticipanteDesconectado,
  montarEstadoPublico,
  registrarEntradaParticipante,
  registrarVotoParticipante,
  reiniciarSalaMesmoConjunto,
  removerParticipanteSala,
  resolverDesempateSala,
  revelarPerguntaSala,
  type SalaHostState,
} from '../utils/salaLogic';
import { gerarId } from '../utils/gameLogic';
import { HostRoomTransport, type StatusConexaoSala } from '../utils/peerRoom';
import { AvatarSticker } from '../components/AvatarSticker';
import { PartyBurst } from '../components/PartyBurst';

interface SalaAnfitriaoScreenProps {
  jogo: Jogo;
  avatares: AvatarItem[];
  fotosDataUrls: Record<string, string>;
  reduzirMovimento: boolean;
  onVoltar: () => void;
}

const CORES_OPCAO = ['card-amarelo', 'card-magenta', 'card-turquesa', 'card-lilas'];

export function SalaAnfitriaoScreen({
  jogo,
  avatares,
  fotosDataUrls,
  reduzirMovimento,
  onVoltar,
}: SalaAnfitriaoScreenProps) {
  const [hostJogadorId] = useState(() => gerarId('host-jog'));
  const [hostParticipa, setHostParticipa] = useState(true);
  const [nomeHost, setNomeHost] = useState('Anfitrião');
  const [avatarHostId, setAvatarHostId] = useState(
    avatares[7]?.id ?? avatares[0]?.id ?? 'tio-detetive'
  );

  const [sala, setSala] = useState<SalaHostState>(() =>
    criarSalaHost(jogo, fotosDataUrls, gerarCodigoSala(), {
      id: hostJogadorId,
      nome: 'Anfitrião',
      avatarId: avatares[7]?.id ?? avatares[0]?.id ?? 'tio-detetive',
    })
  );

  const [statusConexao, setStatusConexao] = useState<StatusConexaoSala>('conectando');
  const [mensagemErroConexao, setMensagemErroConexao] = useState<string | null>(null);
  const [linkCopiado, setLinkCopiado] = useState(false);
  const [altSelecionadaHost, setAltSelecionadaHost] = useState<string | null>(null);
  const [perguntaDesempate, setPerguntaDesempate] = useState('');
  const [acertadoresDesempate, setAcertadoresDesempate] = useState<string[]>([]);
  const [confirmarSaida, setConfirmarSaida] = useState(false);

  const transportRef = useRef<HostRoomTransport | null>(null);
  const salaRef = useRef(sala);
  salaRef.current = sala;

  const avataresPorId = useMemo(
    () => new Map(avatares.map((a) => [a.id, a])),
    [avatares]
  );

  const aplicarAtualizacaoSala = useCallback(
    (updater: (prev: SalaHostState) => SalaHostState) => {
      setSala((prev) => {
        const proxima = updater(prev);
        salaRef.current = proxima;
        const estadoPub = montarEstadoPublico(proxima);
        transportRef.current?.broadcast(estadoPub, proxima.votosPorPergunta);
        return proxima;
      });
    },
    []
  );

  // Inicia o servidor PeerJS do anfitrião
  useEffect(() => {
    const transport = new HostRoomTransport(salaRef.current.codigoSala, {
      onStatusChange: (status, msg) => {
        setStatusConexao(status);
        setMensagemErroConexao(msg ?? null);
      },
      onMensagemParticipante: (msg: MensagemParaHost) => {
        if (msg.tipo === 'ENTRAR') {
          aplicarAtualizacaoSala((prev) =>
            registrarEntradaParticipante(prev, {
              participanteId: msg.participanteId,
              nome: msg.nome,
              avatarId: msg.avatarId,
            })
          );
        } else if (msg.tipo === 'VOTAR') {
          aplicarAtualizacaoSala((prev) =>
            registrarVotoParticipante(
              prev,
              msg.participanteId,
              msg.perguntaIndice,
              msg.alternativaId
            )
          );
        } else if (msg.tipo === 'SAIR') {
          aplicarAtualizacaoSala((prev) =>
            marcarParticipanteDesconectado(prev, msg.participanteId)
          );
        }
      },
      onParticipanteDesconectado: (partId) => {
        aplicarAtualizacaoSala((prev) => marcarParticipanteDesconectado(prev, partId));
      },
    });

    transportRef.current = transport;
    return () => {
      transport.destruir();
      transportRef.current = null;
    };
  }, [aplicarAtualizacaoSala]);

  // Sincroniza participação do próprio anfitrião no lobby
  const alternarParticipacaoHost = (participar: boolean) => {
    setHostParticipa(participar);
    aplicarAtualizacaoSala((prev) => {
      if (participar) {
        return registrarEntradaParticipante(prev, {
          participanteId: hostJogadorId,
          nome: nomeHost,
          avatarId: avatarHostId,
          ehAnfitriao: true,
        });
      }
      return removerParticipanteSala(prev, hostJogadorId);
    });
  };

  const atualizarPerfilHost = (novoNome: string, novoAvatarId: string) => {
    setNomeHost(novoNome);
    setAvatarHostId(novoAvatarId);
    if (!hostParticipa) return;
    aplicarAtualizacaoSala((prev) =>
      registrarEntradaParticipante(prev, {
        participanteId: hostJogadorId,
        nome: novoNome,
        avatarId: novoAvatarId,
        ehAnfitriao: true,
      })
    );
  };

  useEffect(() => {
    setAltSelecionadaHost(null);
  }, [sala.perguntaIndiceAtual, sala.fase]);

  const urlConvite = useMemo(() => {
    if (typeof window === 'undefined') return `/?sala=${sala.codigoSala}`;
    return `${window.location.origin}/?sala=${sala.codigoSala}`;
  }, [sala.codigoSala]);

  const estadoPublico = useMemo(() => montarEstadoPublico(sala), [sala]);

  const copiarLink = async () => {
    try {
      await navigator.clipboard.writeText(urlConvite);
      setLinkCopiado(true);
      setTimeout(() => setLinkCopiado(false), 2200);
    } catch {
      // ignora se clipboard indisponível
    }
  };

  const handleVotarComoHost = () => {
    if (!altSelecionadaHost || !hostParticipa) return;
    aplicarAtualizacaoSala((prev) =>
      registrarVotoParticipante(
        prev,
        hostJogadorId,
        prev.perguntaIndiceAtual,
        altSelecionadaHost
      )
    );
  };

  const jaVotaramSet = new Set(estadoPublico.jaVotaramIds);
  const participantesConectados = sala.participantes.filter((p) => p.conectado);
  const todosVotaram =
    participantesConectados.length > 0 &&
    participantesConectados.every((p) => jaVotaramSet.has(p.id));

  const meuVotoHost = sala.votosPorPergunta[sala.perguntaIndiceAtual]?.[hostJogadorId];
  const hostAcertou =
    Boolean(meuVotoHost) &&
    meuVotoHost === estadoPublico.revelacao?.alternativaCorretaId;

  const vencedor = sala.participantes.find((p) => p.id === sala.vencedorId);
  const detectiveAvatar =
    avatares.find((a) => a.id === 'tio-detetive') ?? avatares[0];

  return (
    <div className="mx-auto max-w-3xl px-4 py-5 pb-16 space-y-5">
      {/* Barra superior da Sala */}
      <header className="party-card bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-[#FFD60A] px-3 py-1 text-xs font-black uppercase text-[#2E0249]">
            <QrCode className="w-4 h-4" /> Sala {sala.codigoSala}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] px-3 py-1 text-xs font-extrabold ${
              statusConexao === 'conectado'
                ? 'bg-[#D4FCF8] text-[#065F46]'
                : statusConexao === 'erro'
                ? 'bg-[#FFD8EB] text-[#9D174D]'
                : 'bg-[#FFF3A1] text-[#2E0249]'
            }`}
          >
            {statusConexao === 'erro' ? (
              <WifiOff className="w-3.5 h-3.5" />
            ) : (
              <Wifi className="w-3.5 h-3.5" />
            )}
            {statusConexao === 'conectado'
              ? 'Sala online'
              : statusConexao === 'conectando'
              ? 'Abrindo sala...'
              : statusConexao === 'reconectando'
              ? 'Reconectando...'
              : 'Erro na sala'}
          </span>

          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#5B21B6]">
            <Users className="w-4 h-4" /> {participantesConectados.length} online
          </span>
        </div>

        <button
          type="button"
          onClick={() => setConfirmarSaida(true)}
          className="party-btn bg-[#FFD8EB] px-3.5 py-2 text-xs font-extrabold text-[#2E0249]"
        >
          <LogOut className="w-4 h-4" /> Encerrar sala
        </button>
      </header>

      {mensagemErroConexao && (
        <div
          role="alert"
          className="party-card-sm bg-[#FFD8EB] p-4 text-sm font-extrabold text-[#2E0249]"
        >
          {mensagemErroConexao}
        </div>
      )}

      {/* FASE 1: LOBBY COM QR CODE */}
      {sala.fase === 'lobby' && (
        <div className="space-y-5">
          <section className="party-card bg-white p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="rounded-3xl border-4 border-[#3B0764] bg-white p-4 shadow-[0_6px_0_#3B0764]">
                <QRCodeSVG
                  value={urlConvite}
                  size={200}
                  bgColor="#FFFFFF"
                  fgColor="#3B0764"
                  level="M"
                />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-black uppercase tracking-wider text-[#5B21B6]">
                  Código da sala
                </div>
                <div className="font-display text-4xl font-bold tracking-widest text-[#3B0764]">
                  {sala.codigoSala}
                </div>
              </div>
              <button
                type="button"
                onClick={copiarLink}
                className="party-btn bg-[#D4FCF8] px-4 py-2 text-sm text-[#2E0249]"
              >
                {linkCopiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {linkCopiado ? 'Link copiado!' : 'Copiar link de convite'}
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#3B0764]">
                  {sala.tituloJogo}
                </h1>
                <p className="text-sm font-bold text-[#5B21B6] mt-1">
                  Cada familiar aponta a câmera do próprio celular para o QR Code, coloca o nome e entra na hora!
                </p>
              </div>

              <div className="rounded-2xl border-2 border-[#3B0764] bg-[#FFF9EB] p-3.5 space-y-3">
                <label className="flex items-center gap-2.5 cursor-pointer font-extrabold text-sm text-[#2E0249]">
                  <input
                    type="checkbox"
                    checked={hostParticipa}
                    onChange={(e) => alternarParticipacaoHost(e.target.checked)}
                    className="w-5 h-5 accent-[#5B21B6]"
                  />
                  Também quero responder pelo meu celular
                </label>

                {hostParticipa && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={nomeHost}
                      onChange={(e) => atualizarPerfilHost(e.target.value, avatarHostId)}
                      placeholder="Seu nome na rodada"
                      aria-label="Seu nome como anfitrião jogador"
                      className="w-full rounded-xl border-2 border-[#3B0764] bg-white px-3 py-2 text-sm font-extrabold text-[#2E0249]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {avatares.slice(0, 8).map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => atualizarPerfilHost(nomeHost, av.id)}
                          title={av.nome}
                          className={`rounded-xl border-2 p-1 cursor-pointer ${
                            avatarHostId === av.id
                              ? 'border-[#3B0764] bg-[#FFD60A]'
                              : 'border-transparent bg-white'
                          }`}
                        >
                          <AvatarSticker avatar={av} sizeClass="w-8 h-8" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="text-xs font-extrabold text-[#5B21B6]">
                {sala.perguntas.length} pergunta(s) pronta(s) • Mantenha esta tela aberta para conduzir a rodada.
              </div>
            </div>
          </section>

          {/* Participantes conectados */}
          <section className="party-card bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#3B0764]">
                Participantes na sala ({sala.participantes.length})
              </h2>
            </div>

            {sala.participantes.length === 0 ? (
              <p className="rounded-xl border-2 border-dashed border-[#7C3AED] p-5 text-center text-sm font-bold text-[#5B21B6]">
                Aguardando a família escanear o QR Code ou digitar o código {sala.codigoSala}...
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {sala.participantes.map((part, idx) => {
                  const av = avataresPorId.get(part.avatarId);
                  return (
                    <div
                      key={part.id}
                      className={`party-card-sm p-2.5 flex items-center justify-between gap-2 ${
                        part.conectado ? 'bg-[#D4FCF8]' : 'bg-white opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarSticker
                          avatar={av}
                          sizeClass="w-11 h-11 shrink-0"
                          animacao={part.conectado ? 'idle' : 'none'}
                          delayMs={idx * 140}
                        />
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm text-[#2E0249] truncate">
                            {part.nome}
                          </div>
                          <div className="text-[11px] font-bold text-[#5B21B6]">
                            {part.ehAnfitriao
                              ? 'Anfitrião'
                              : part.conectado
                              ? 'Pronto!'
                              : 'Reconectando'}
                          </div>
                        </div>
                      </div>
                      {!part.ehAnfitriao && (
                        <button
                          type="button"
                          onClick={() =>
                            aplicarAtualizacaoSala((prev) =>
                              removerParticipanteSala(prev, part.id)
                            )
                          }
                          aria-label={`Remover ${part.nome}`}
                          className="p-1 text-[#9D174D] hover:bg-white rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={sala.participantes.length === 0}
              onClick={() => aplicarAtualizacaoSala(iniciarRodadaSala)}
              className="party-btn bg-[#FF4FA3] text-white w-full py-4 text-lg"
            >
              <Play className="w-5 h-5" /> Iniciar rodada ao vivo ({sala.perguntas.length}{' '}
              perguntas)
            </button>
          </section>
        </div>
      )}

      {/* FASE 2: PERGUNTA AO VIVO */}
      {sala.fase === 'pergunta' && estadoPublico.perguntaAtual && (
        <div className="space-y-4">
          <section className="party-card bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border-2 border-[#3B0764] bg-[#DFBDFF] px-3 py-0.5 text-xs font-black uppercase text-[#2E0249]">
                Pergunta {estadoPublico.perguntaAtual.indice + 1} de{' '}
                {estadoPublico.perguntaAtual.totalPerguntas} •{' '}
                {estadoPublico.perguntaAtual.categoria}
              </span>

              <span className="rounded-full border-2 border-[#3B0764] bg-[#FFF3A1] px-3 py-0.5 text-xs font-black text-[#2E0249]">
                Respostas: {jaVotaramSet.size} de {sala.participantes.length}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2E0249]">
              {estadoPublico.perguntaAtual.texto}
            </h1>

            {/* Se o anfitrião também participa, pode votar aqui mesmo */}
            {hostParticipa && !meuVotoHost ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {estadoPublico.perguntaAtual.alternativas.map((alt, idx) => {
                    const av = avataresPorId.get(alt.avatarId);
                    const sel = altSelecionadaHost === alt.id;
                    return (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => setAltSelecionadaHost(alt.id)}
                        className={`party-card-sm ${CORES_OPCAO[idx % CORES_OPCAO.length]} p-3 flex flex-col items-center text-center gap-2 cursor-pointer ${
                          sel ? 'ring-4 ring-[#FF3B9A] -translate-y-1' : ''
                        }`}
                      >
                        {sel && (
                          <span className="rounded-full bg-[#3B0764] text-white px-2.5 py-0.5 text-xs font-black">
                            ✓ Selecionado
                          </span>
                        )}
                        <AvatarSticker
                          avatar={av}
                          sizeClass="w-20 h-20"
                          animacao={sel ? 'selected' : 'idle'}
                          delayMs={sel ? 0 : idx * 160}
                        />
                        <span className="font-display text-lg font-bold text-[#2E0249]">
                          {alt.nomePessoa}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={!altSelecionadaHost}
                  onClick={handleVotarComoHost}
                  className="party-btn bg-[#2EE6D6] text-[#2E0249] w-full py-3.5 text-base"
                >
                  <Check className="w-5 h-5" /> Confirmar meu palpite
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-[#3B0764] bg-[#FFF9EB] p-4 space-y-3">
                {hostParticipa && meuVotoHost && (
                  <div className="text-sm font-black text-[#047857]">
                    ✓ Seu palpite foi registrado! Acompanhe quem já votou:
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {sala.participantes.map((p) => {
                    const votou = jaVotaramSet.has(p.id);
                    return (
                      <span
                        key={p.id}
                        className={`rounded-full border-2 border-[#3B0764] px-3 py-1 text-xs font-extrabold ${
                          votou
                            ? 'bg-[#D4FCF8] text-[#065F46]'
                            : 'bg-white text-[#5B21B6]'
                        }`}
                      >
                        {votou ? '✓ ' : '⏳ '}
                        {p.nome}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => aplicarAtualizacaoSala(revelarPerguntaSala)}
              className={`party-btn w-full py-4 text-lg ${
                todosVotaram
                  ? 'bg-[#FFD60A] text-[#2E0249]'
                  : 'bg-[#FF4FA3] text-white'
              }`}
            >
              <Eye className="w-5 h-5" />
              {todosVotaram
                ? 'Todos responderam! Revelar agora'
                : `Revelar resposta agora (${jaVotaramSet.size}/${sala.participantes.length})`}
            </button>
          </section>
        </div>
      )}

      {/* FASE 3: REVELAÇÃO SINCRONIZADA */}
      {sala.fase === 'revelacao' && estadoPublico.revelacao && (
        <div className="space-y-4">
          <section className="party-card bg-white p-5 sm:p-6 space-y-5 relative overflow-hidden">
            <PartyBurst
              ativo={true}
              reduzirMovimento={reduzirMovimento}
              variante="acerto"
            />

            <div className="relative z-20 space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-4 party-card-sm bg-[#D4FCF8] p-4">
                {estadoPublico.revelacao.fotosPorPessoaId[
                  estadoPublico.revelacao.pessoaCorretaId
                ] ? (
                  <img
                    src={
                      estadoPublico.revelacao.fotosPorPessoaId[
                        estadoPublico.revelacao.pessoaCorretaId
                      ]
                    }
                    alt={`Foto de ${estadoPublico.revelacao.nomeCorreto}`}
                    className="w-36 h-36 rounded-2xl border-4 border-[#3B0764] object-cover shadow-[0_5px_0_#3B0764] anim-avatar-reveal shrink-0"
                  />
                ) : (
                  <AvatarSticker
                    avatar={avataresPorId.get(estadoPublico.revelacao.avatarCorretoId)}
                    sizeClass="w-36 h-36 shrink-0"
                    animacao="reveal"
                  />
                )}

                <div className="text-center sm:text-left space-y-1">
                  <div className="text-xs font-black uppercase tracking-wider text-[#065F46]">
                    Quem foi de verdade:
                  </div>
                  <h2 className="font-display text-3xl font-bold text-[#2E0249]">
                    {estadoPublico.revelacao.nomeCorreto}
                  </h2>
                  {hostParticipa && (
                    <div
                      className={`inline-block rounded-full border-2 border-[#3B0764] px-3 py-1 text-xs font-black ${
                        hostAcertou
                          ? 'bg-[#FFD60A] text-[#2E0249]'
                          : 'bg-[#FFD8EB] text-[#2E0249]'
                      }`}
                    >
                      {hostAcertou
                        ? 'Você acertou! +1 ponto'
                        : 'Você não acertou desta vez'}
                    </div>
                  )}
                </div>
              </div>

              {/* Palpites de toda a família */}
              <div className="space-y-2">
                <h3 className="text-sm font-black uppercase text-[#5B21B6]">
                  Como a sala votou:
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {estadoPublico.perguntaAtual?.alternativas.map((alt) => {
                    const quemVotou =
                      estadoPublico.revelacao?.votosPorAlternativa[alt.id] ?? [];
                    const eCorreta =
                      alt.id === estadoPublico.revelacao?.alternativaCorretaId;
                    return (
                      <div
                        key={alt.id}
                        className={`party-card-sm p-3 ${
                          eCorreta ? 'bg-[#FFF3A1]' : 'bg-[#FFFDF7]'
                        }`}
                      >
                        <div className="font-extrabold text-sm text-[#2E0249]">
                          {alt.nomePessoa} {eCorreta ? '✓' : ''}
                        </div>
                        <div className="text-xs font-bold text-[#5B21B6] mt-0.5">
                          {quemVotou.length > 0
                            ? quemVotou.join(', ')
                            : 'Ninguém votou aqui'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Placar ao vivo */}
              <div className="space-y-2">
                <h3 className="text-sm font-black uppercase text-[#5B21B6] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" /> Placar ao vivo da sala
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {sala.participantes.map((p, idx) => (
                    <div
                      key={p.id}
                      className="party-card-sm bg-[#F3E8FF] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="font-extrabold text-xs sm:text-sm text-[#2E0249] truncate">
                        {idx + 1}º {p.nome}
                      </span>
                      <span className="font-black text-sm text-[#3B0764]">
                        {p.pontos} pt{p.pontos === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => aplicarAtualizacaoSala(avancarSala)}
                className="party-btn bg-[#2EE6D6] text-[#2E0249] w-full py-4 text-lg"
              >
                {sala.perguntaIndiceAtual + 1 >= sala.perguntas.length
                  ? 'Ver resultado final na sala'
                  : 'Próxima pergunta'}
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </section>
        </div>
      )}

      {/* FASE 4: DESEMPATE AO VIVO */}
      {sala.fase === 'desempate' && sala.desempate && (
        <section className="party-card bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border-3 border-[#3B0764] bg-[#FFD60A] p-2.5">
              <Swords className="w-6 h-6 text-[#2E0249]" />
            </div>
            <div>
              <div className="text-xs font-black uppercase text-[#BE185D]">
                Empate no 1º lugar • Rodada {sala.desempate.rodadaNumero}
              </div>
              <h2 className="font-display text-2xl font-bold text-[#3B0764]">
                Desempate ao vivo!
              </h2>
            </div>
          </div>

          <textarea
            rows={2}
            value={perguntaDesempate}
            onChange={(e) => setPerguntaDesempate(e.target.value)}
            placeholder="Digite ou fale em voz alta uma pergunta de desempate para os empatados..."
            className="w-full rounded-xl border-3 border-[#3B0764] bg-[#FFFDF7] p-3 text-base font-bold text-[#2E0249]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {sala.participantes
              .filter((p) => sala.desempate?.finalistasIds.includes(p.id))
              .map((fin) => {
                const marcado = acertadoresDesempate.includes(fin.id);
                return (
                  <button
                    key={fin.id}
                    type="button"
                    onClick={() =>
                      setAcertadoresDesempate((prev) =>
                        prev.includes(fin.id)
                          ? prev.filter((id) => id !== fin.id)
                          : [...prev, fin.id]
                      )
                    }
                    className={`party-btn p-3.5 justify-between ${
                      marcado ? 'bg-[#2EE6D6] text-[#2E0249]' : 'bg-white text-[#3B0764]'
                    }`}
                  >
                    <span>{fin.nome}</span>
                    <span className="text-xs font-black">
                      {marcado ? '✓ Acertou' : 'Marcar acerto'}
                    </span>
                  </button>
                );
              })}
          </div>

          <button
            type="button"
            onClick={() => {
              aplicarAtualizacaoSala((prev) =>
                resolverDesempateSala(prev, perguntaDesempate, acertadoresDesempate)
              );
              setAcertadoresDesempate([]);
              setPerguntaDesempate('');
            }}
            className="party-btn bg-[#FF4FA3] text-white w-full py-4 text-lg"
          >
            <Check className="w-5 h-5" /> Confirmar desempate
          </button>
        </section>
      )}

      {/* FASE 5: RESULTADO FINAL NA SALA */}
      {sala.fase === 'resultado' && (
        <div className="space-y-4">
          <section className="party-card card-amarelo p-6 text-center relative overflow-hidden space-y-4">
            <PartyBurst
              ativo={true}
              reduzirMovimento={reduzirMovimento}
              variante="vencedor"
            />
            <div className="relative z-20 space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#3B0764] bg-[#FF4FA3] px-4 py-1 text-xs font-black uppercase text-white">
                <Award className="w-4 h-4" /> Detetive da Família
              </div>

              <div className="flex justify-center">
                <div className="rounded-3xl border-4 border-[#3B0764] bg-white p-3 shadow-[0_6px_0_#3B0764]">
                  <AvatarSticker
                    avatar={detectiveAvatar}
                    sizeClass="w-32 h-32"
                    animacao="celebrate"
                  />
                </div>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#2E0249]">
                {vencedor?.nome ?? sala.participantes[0]?.nome}
              </h1>
              <p className="text-sm font-extrabold text-[#3B0764]">
                {vencedor?.pontos ?? sala.participantes[0]?.pontos ?? 0} ponto(s) no placar final!
              </p>
            </div>
          </section>

          <section className="party-card bg-white p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-[#3B0764] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#FF3B9A]" /> Placar final da sala
            </h2>

            <div className="space-y-2">
              {sala.participantes.map((p, idx) => (
                <div
                  key={p.id}
                  className={`party-card-sm p-3 flex items-center justify-between ${
                    p.id === sala.vencedorId ? 'bg-[#D4FCF8]' : 'bg-[#FFFDF7]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full border-2 border-[#3B0764] bg-[#FFD60A] flex items-center justify-center font-black text-xs">
                      {idx + 1}º
                    </span>
                    <AvatarSticker
                      avatar={avataresPorId.get(p.avatarId)}
                      sizeClass="w-9 h-9"
                    />
                    <span className="font-extrabold text-sm text-[#2E0249]">
                      {p.nome} {p.id === sala.vencedorId ? '🏆' : ''}
                    </span>
                  </div>
                  <span className="font-display text-lg font-bold text-[#3B0764]">
                    {p.pontos} pt{p.pontos === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => aplicarAtualizacaoSala(reiniciarSalaMesmoConjunto)}
                className="party-btn bg-[#FFD60A] text-[#2E0249] flex-1 py-3.5"
              >
                <RotateCcw className="w-5 h-5" /> Jogar de novo na mesma sala
              </button>
              <button
                type="button"
                onClick={onVoltar}
                className="party-btn bg-[#F3E8FF] text-[#3B0764] py-3.5 px-5"
              >
                Encerrar sala
              </button>
            </div>
          </section>
        </div>
      )}

      {confirmarSaida && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2E0249]/70 p-4"
        >
          <div className="party-card w-full max-w-sm bg-white p-5 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#3B0764]">
              Encerrar esta sala ao vivo?
            </h2>
            <p className="text-sm font-bold text-[#5B21B6]">
              Os celulares conectados serão desconectados da sala {sala.codigoSala}.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmarSaida(false)}
                className="party-btn bg-white px-4 py-2.5 text-sm text-[#3B0764]"
              >
                Continuar na sala
              </button>
              <button
                type="button"
                onClick={onVoltar}
                className="party-btn bg-[#FFD8EB] px-4 py-2.5 text-sm text-[#2E0249]"
              >
                Encerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
