import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  RefreshCw,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type { AvatarItem } from '../types/game';
import type { EstadoSalaPublico } from '../types/sala';
import { gerarId } from '../utils/gameLogic';
import { ParticipanteRoomTransport, type StatusConexaoSala } from '../utils/peerRoom';
import { AvatarSticker } from '../components/AvatarSticker';
import { PartyBurst } from '../components/PartyBurst';

interface SalaParticipanteScreenProps {
  codigoInicial?: string;
  avatares: AvatarItem[];
  reduzirMovimento: boolean;
  onVoltarInicio: () => void;
}

const CORES_OPCAO = ['card-amarelo', 'card-magenta', 'card-turquesa', 'card-lilas'];
const PARTICIPANTE_SESSION_KEY = 'qef-participante-sessao';

export function SalaParticipanteScreen({
  codigoInicial = '',
  avatares,
  reduzirMovimento,
  onVoltarInicio,
}: SalaParticipanteScreenProps) {
  const sessaoSalva = useMemo(() => {
    try {
      const raw = sessionStorage.getItem(PARTICIPANTE_SESSION_KEY);
      return raw
        ? (JSON.parse(raw) as {
            participanteId: string;
            codigoSala: string;
            nome: string;
            avatarId: string;
          })
        : null;
    } catch {
      return null;
    }
  }, []);

  const [participanteId] = useState(
    () => sessaoSalva?.participanteId ?? gerarId('part')
  );
  const [codigoSala, setCodigoSala] = useState(
    () => codigoInicial.toUpperCase() || sessaoSalva?.codigoSala || ''
  );
  const [nome, setNome] = useState(() => sessaoSalva?.nome ?? '');
  const [avatarId, setAvatarId] = useState(
    () => sessaoSalva?.avatarId ?? avatares[0]?.id ?? 'tio-do-bigode'
  );

  const [conectadoSolicitado, setConectadoSolicitado] = useState(false);
  const [statusConexao, setStatusConexao] = useState<StatusConexaoSala>('conectando');
  const [mensagemStatus, setMensagemStatus] = useState<string | null>(null);
  const [estadoSala, setEstadoSala] = useState<EstadoSalaPublico | null>(null);
  const [meusPalpites, setMeusPalpites] = useState<Record<number, string>>({});
  const [alternativaSelecionada, setAlternativaSelecionada] = useState<string | null>(null);
  const [erroForm, setErroForm] = useState<string | null>(null);

  const transportRef = useRef<ParticipanteRoomTransport | null>(null);

  const avataresPorId = useMemo(
    () => new Map(avatares.map((a) => [a.id, a])),
    [avatares]
  );

  // Limpa seleção ao trocar de pergunta
  useEffect(() => {
    setAlternativaSelecionada(null);
  }, [estadoSala?.perguntaAtual?.indice, estadoSala?.fase]);

  useEffect(() => {
    return () => {
      transportRef.current?.destruir();
      transportRef.current = null;
    };
  }, []);

  const iniciarConexao = (codigoLimpo: string, nomeLimpo: string, avatarEscolhido: string) => {
    transportRef.current?.destruir();

    try {
      sessionStorage.setItem(
        PARTICIPANTE_SESSION_KEY,
        JSON.stringify({
          participanteId,
          codigoSala: codigoLimpo,
          nome: nomeLimpo,
          avatarId: avatarEscolhido,
        })
      );
    } catch {
      // ignora
    }

    setConectadoSolicitado(true);
    setMensagemStatus('Conectando à sala...');

    const transport = new ParticipanteRoomTransport(
      codigoLimpo,
      {
        participanteId,
        nome: nomeLimpo,
        avatarId: avatarEscolhido,
      },
      {
        onStatusChange: (status, msg) => {
          setStatusConexao(status);
          setMensagemStatus(msg ?? null);
        },
        onEstadoRecebido: (estado, palpites) => {
          setEstadoSala(estado);
          setMeusPalpites(palpites);
        },
      }
    );

    transportRef.current = transport;
  };

  const handleEntrar = (e: React.FormEvent) => {
    e.preventDefault();
    const codigoLimpo = codigoSala.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const nomeLimpo = nome.trim();

    if (!codigoLimpo) {
      setErroForm('Digite o código da sala que aparece no celular do anfitrião.');
      return;
    }
    if (!nomeLimpo) {
      setErroForm('Digite o seu nome ou apelido para entrar.');
      return;
    }

    setErroForm(null);
    iniciarConexao(codigoLimpo, nomeLimpo, avatarId);
  };

  const handleConfirmarVoto = () => {
    if (!estadoSala?.perguntaAtual || !alternativaSelecionada) return;
    const idx = estadoSala.perguntaAtual.indice;
    // Atualiza otimisticamente o bloqueio local; o host também valida idempotência
    setMeusPalpites((prev) => ({ ...prev, [idx]: alternativaSelecionada }));
    transportRef.current?.enviar({
      tipo: 'VOTAR',
      participanteId,
      perguntaIndice: idx,
      alternativaId: alternativaSelecionada,
    });
  };

  const handleSair = () => {
    transportRef.current?.destruir();
    transportRef.current = null;
    try {
      sessionStorage.removeItem(PARTICIPANTE_SESSION_KEY);
    } catch {
      // ignora
    }
    onVoltarInicio();
  };

  // Tela de entrada (QR Code ou código manual)
  if (!conectadoSolicitado) {
    return (
      <div className="mx-auto max-w-lg px-4 py-6 pb-16 space-y-5">
        <button
          type="button"
          onClick={onVoltarInicio}
          className="party-btn bg-[#F3E8FF] px-4 py-2 text-sm text-[#3B0764]"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar ao início
        </button>

        <form onSubmit={handleEntrar} className="party-card bg-white p-5 sm:p-6 space-y-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-[#2EE6D6] px-3 py-1 text-xs font-black uppercase text-[#2E0249] mb-2">
              <Sparkles className="w-3.5 h-3.5" /> Entrar na sala ao vivo
            </span>
            <h1 className="font-display text-3xl font-bold text-[#3B0764]">
              Jogar no seu celular
            </h1>
            <p className="text-sm font-bold text-[#5B21B6] mt-1">
              Coloque seu nome, escolha uma figurinha e entre na partida da família!
            </p>
          </div>

          <div>
            <label
              htmlFor="part-codigo-sala"
              className="block text-sm font-extrabold text-[#3B0764] mb-1"
            >
              Código da sala
            </label>
            <input
              id="part-codigo-sala"
              type="text"
              value={codigoSala}
              onChange={(e) => setCodigoSala(e.target.value.toUpperCase())}
              placeholder="Ex.: F4M9K"
              className="w-full rounded-xl border-3 border-[#3B0764] bg-[#FFFDF7] px-4 py-3 font-display text-2xl font-bold tracking-widest uppercase text-[#2E0249]"
            />
          </div>

          <div>
            <label
              htmlFor="part-nome"
              className="block text-sm font-extrabold text-[#3B0764] mb-1"
            >
              Seu nome ou apelido
            </label>
            <input
              id="part-nome"
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Primo Rafa"
              autoFocus={Boolean(codigoInicial)}
              className="w-full rounded-xl border-3 border-[#3B0764] bg-[#FFFDF7] px-4 py-3 text-base font-extrabold text-[#2E0249]"
            />
          </div>

          <div>
            <span className="block text-sm font-extrabold text-[#3B0764] mb-2">
              Escolha sua figurinha de perfil
            </span>
            <div className="grid grid-cols-4 gap-2">
              {avatares.slice(0, 12).map((av) => {
                const ativo = avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    className={`rounded-2xl border-2 p-1.5 flex flex-col items-center cursor-pointer ${
                      ativo
                        ? 'border-[#3B0764] bg-[#FFD60A] shadow-[0_3px_0_#3B0764]'
                        : 'border-[#E9D5FF] bg-[#FFFDF7]'
                    }`}
                  >
                    <AvatarSticker
                      avatar={av}
                      sizeClass="w-11 h-11"
                      animacao={ativo ? 'selected' : 'none'}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {erroForm && (
            <div
              role="alert"
              className="rounded-xl border-2 border-[#3B0764] bg-[#FFD8EB] p-3 text-sm font-bold text-[#2E0249]"
            >
              {erroForm}
            </div>
          )}

          <button
            type="submit"
            className="party-btn bg-[#FF4FA3] text-white w-full py-4 text-lg"
          >
            Entrar na sala!
          </button>
        </form>
      </div>
    );
  }

  // Já solicitou conexão -> exibe estado sincronizado
  const eu = estadoSala?.participantes.find((p) => p.id === participanteId);
  const pergunta = estadoSala?.perguntaAtual;
  const meuPalpiteAtual = pergunta ? meusPalpites[pergunta.indice] : undefined;
  const revelacao = estadoSala?.revelacao;
  const euAcertei =
    Boolean(meuPalpiteAtual) && meuPalpiteAtual === revelacao?.alternativaCorretaId;

  const altQueEuEscolhi =
    pergunta && meuPalpiteAtual
      ? pergunta.alternativas.find((a) => a.id === meuPalpiteAtual)
      : undefined;

  const detectiveAvatar =
    avatares.find((a) => a.id === 'tio-detetive') ?? avatares[0];
  const vencedor = estadoSala?.participantes.find(
    (p) => p.id === estadoSala.vencedorId
  );

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 pb-14 space-y-4">
      {/* Barra superior do participante */}
      <header className="party-card bg-white p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl border-2 border-[#3B0764] bg-[#FFD60A] px-3 py-1 text-xs font-black text-[#2E0249]">
            {nome} • {eu?.pontos ?? 0} pt{(eu?.pontos ?? 0) === 1 ? '' : 's'}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border-2 border-[#3B0764] px-2.5 py-1 text-xs font-extrabold ${
              statusConexao === 'conectado'
                ? 'bg-[#D4FCF8] text-[#065F46]'
                : 'bg-[#FFD8EB] text-[#9D174D]'
            }`}
          >
            {statusConexao === 'conectado' ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            Sala {codigoSala}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {statusConexao !== 'conectado' && (
            <button
              type="button"
              onClick={() => transportRef.current?.reconectar()}
              className="party-btn bg-[#FFF3A1] px-3 py-1.5 text-xs text-[#2E0249]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reconectar
            </button>
          )}
          <button
            type="button"
            onClick={handleSair}
            className="party-btn bg-white px-3 py-1.5 text-xs text-[#5B21B6]"
          >
            Sair
          </button>
        </div>
      </header>

      {(!estadoSala || statusConexao === 'erro') && (
        <div className="party-card bg-white p-6 text-center space-y-3">
          <div className="font-display text-2xl font-bold text-[#3B0764]">
            {statusConexao === 'erro' ? 'Ops, problema na conexão' : 'Conectando...'}
          </div>
          <p className="text-sm font-bold text-[#5B21B6]">
            {mensagemStatus ?? 'Procurando a sala do anfitrião...'}
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => transportRef.current?.reconectar()}
              className="party-btn bg-[#2EE6D6] px-4 py-2.5 text-sm text-[#2E0249]"
            >
              <RefreshCw className="w-4 h-4" /> Tentar novamente
            </button>
            <button
              type="button"
              onClick={() => setConectadoSolicitado(false)}
              className="party-btn bg-white px-4 py-2.5 text-sm text-[#3B0764]"
            >
              Alterar código
            </button>
          </div>
        </div>
      )}

      {/* LOBBY DO PARTICIPANTE */}
      {estadoSala && estadoSala.fase === 'lobby' && (
        <section className="party-card bg-white p-5 sm:p-6 text-center space-y-5">
          <div className="flex justify-center">
            <AvatarSticker
              avatar={avataresPorId.get(avatarId)}
              sizeClass="w-24 h-24"
              animacao="idle"
            />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-[#D4FCF8] px-3 py-1 text-xs font-black text-[#065F46] mb-2">
              <Check className="w-3.5 h-3.5" /> Você entrou na sala!
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#3B0764]">
              {estadoSala.tituloJogo}
            </h1>
            <p className="text-sm font-bold text-[#5B21B6] mt-1">
              Aguardando o anfitrião iniciar a primeira pergunta...
            </p>
          </div>

          <div className="rounded-2xl border-2 border-[#3B0764] bg-[#FFF9EB] p-4 space-y-2 text-left">
            <div className="text-xs font-black uppercase text-[#5B21B6] flex items-center gap-1.5">
              <Users className="w-4 h-4" /> Na sala agora ({estadoSala.participantes.length}):
            </div>
            <div className="flex flex-wrap gap-2">
              {estadoSala.participantes.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-white px-3 py-1 text-xs font-extrabold text-[#2E0249]"
                >
                  <AvatarSticker avatar={avataresPorId.get(p.avatarId)} sizeClass="w-5 h-5" />
                  {p.nome}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* PERGUNTA ATIVA NO CELULAR DO PARTICIPANTE */}
      {estadoSala && estadoSala.fase === 'pergunta' && pergunta && (
        <section className="party-card bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full border-2 border-[#3B0764] bg-[#DFBDFF] px-3 py-0.5 text-xs font-black uppercase text-[#2E0249]">
              Pergunta {pergunta.indice + 1} de {pergunta.totalPerguntas}
            </span>
            <span className="text-xs font-extrabold text-[#5B21B6]">
              {estadoSala.jaVotaramIds.length} de {estadoSala.participantes.length} responderam
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2E0249] leading-snug">
            {pergunta.texto}
          </h1>

          {!meuPalpiteAtual ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3" role="radiogroup">
                {pergunta.alternativas.map((alt, idx) => {
                  const sel = alternativaSelecionada === alt.id;
                  const av = avataresPorId.get(alt.avatarId);
                  return (
                    <button
                      key={alt.id}
                      type="button"
                      role="radio"
                      aria-checked={sel}
                      onClick={() => setAlternativaSelecionada(alt.id)}
                      className={`party-card-sm ${CORES_OPCAO[idx % CORES_OPCAO.length]} p-3.5 flex flex-col items-center text-center gap-2 cursor-pointer transition ${
                        sel ? 'ring-4 ring-[#FF3B9A] -translate-y-1' : ''
                      }`}
                    >
                      {sel && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#3B0764] text-white px-2.5 py-0.5 text-xs font-black">
                          <Check className="w-3 h-3" /> Selecionado
                        </span>
                      )}
                      <AvatarSticker
                        avatar={av}
                        sizeClass="w-20 h-20"
                        animacao={sel ? 'selected' : 'idle'}
                        delayMs={sel ? 0 : idx * 170}
                      />
                      <span className="font-display text-lg font-bold text-[#2E0249] leading-tight">
                        {alt.nomePessoa}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={!alternativaSelecionada}
                onClick={handleConfirmarVoto}
                className="party-btn bg-[#FF4FA3] text-white w-full py-4 text-lg"
              >
                <Sparkles className="w-5 h-5" /> Confirmar palpite
              </button>
            </div>
          ) : (
            <div className="party-card-sm card-turquesa p-5 text-center space-y-3">
              <Clock className="w-8 h-8 mx-auto text-[#3B0764]" />
              <div className="font-display text-xl font-bold text-[#2E0249]">
                Palpite enviado: {altQueEuEscolhi?.nomePessoa}!
              </div>
              <p className="text-sm font-bold text-[#3B0764]">
                Aguardando os outros familiares responderem para o anfitrião revelar...
              </p>
            </div>
          )}
        </section>
      )}

      {/* REVELAÇÃO SINCRONIZADA NO CELULAR DO PARTICIPANTE */}
      {estadoSala && estadoSala.fase === 'revelacao' && revelacao && (
        <section className="party-card bg-white p-5 space-y-5 relative overflow-hidden">
          <PartyBurst
            ativo={euAcertei}
            reduzirMovimento={reduzirMovimento}
            variante="acerto"
          />

          <div className="relative z-20 space-y-4">
            {/* Resultado individual deste aparelho */}
            {altQueEuEscolhi && (
              <div
                className={`party-card-sm p-4 flex flex-col sm:flex-row items-center gap-4 ${
                  euAcertei ? 'bg-[#D4FCF8]' : 'bg-[#FFF3A1]'
                }`}
              >
                {revelacao.fotosPorPessoaId[altQueEuEscolhi.pessoaId] ? (
                  <img
                    src={revelacao.fotosPorPessoaId[altQueEuEscolhi.pessoaId]}
                    alt={`Foto de ${altQueEuEscolhi.nomePessoa}`}
                    className={`w-32 h-32 rounded-2xl border-4 border-[#3B0764] object-cover shrink-0 ${
                      euAcertei ? 'anim-avatar-reveal' : 'anim-avatar-wrong'
                    }`}
                  />
                ) : (
                  <AvatarSticker
                    avatar={avataresPorId.get(altQueEuEscolhi.avatarId)}
                    sizeClass="w-32 h-32 shrink-0"
                    animacao={euAcertei ? 'reveal' : 'wrong'}
                  />
                )}

                <div className="text-center sm:text-left space-y-2">
                  <div className="text-xs font-black uppercase text-[#5B21B6]">
                    Você escolheu: {altQueEuEscolhi.nomePessoa}
                  </div>
                  {euAcertei ? (
                    <div className="inline-flex items-center gap-1.5 rounded-2xl border-3 border-[#3B0764] bg-[#FFD60A] px-4 py-2 font-display text-xl font-bold text-[#2E0249]">
                      <Check className="w-5 h-5" /> Acertou! +1 ponto
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 rounded-2xl border-3 border-[#3B0764] bg-[#FFD8EB] px-4 py-2 font-display text-lg font-bold text-[#2E0249]">
                      <XCircle className="w-5 h-5" /> Errou! 0 pontos
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quem foi de verdade (quando errou ou quando não votou a tempo) */}
            {(!euAcertei || !altQueEuEscolhi) && (
              <div className="party-card-sm card-lilas p-4 flex items-center gap-4">
                {revelacao.fotosPorPessoaId[revelacao.pessoaCorretaId] ? (
                  <img
                    src={revelacao.fotosPorPessoaId[revelacao.pessoaCorretaId]}
                    alt={`Foto de ${revelacao.nomeCorreto}`}
                    className="w-20 h-20 rounded-2xl border-3 border-[#3B0764] object-cover shrink-0"
                  />
                ) : (
                  <AvatarSticker
                    avatar={avataresPorId.get(revelacao.avatarCorretoId)}
                    sizeClass="w-20 h-20 shrink-0"
                    animacao="reveal"
                  />
                )}
                <div>
                  <div className="text-xs font-black uppercase text-[#5B21B6]">
                    Quem foi de verdade:
                  </div>
                  <div className="font-display text-2xl font-bold text-[#2E0249]">
                    {revelacao.nomeCorreto}
                  </div>
                </div>
              </div>
            )}

            {/* Placar ao vivo da sala inteira */}
            <div className="space-y-2">
              <div className="text-xs font-black uppercase text-[#5B21B6] flex items-center gap-1.5">
                <Trophy className="w-4 h-4" /> Placar da sala
              </div>
              <div className="space-y-1.5">
                {estadoSala.participantes.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`party-card-sm px-3 py-2 flex items-center justify-between ${
                      p.id === participanteId ? 'bg-[#FFD60A]' : 'bg-[#FFFDF7]'
                    }`}
                  >
                    <span className="font-extrabold text-sm text-[#2E0249]">
                      {idx + 1}º {p.nome} {p.id === participanteId ? '(Você)' : ''}
                    </span>
                    <span className="font-black text-sm text-[#3B0764]">
                      {p.pontos} pt{p.pontos === 1 ? '' : 's'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-center text-xs font-extrabold text-[#5B21B6]">
              Aguardando o anfitrião avançar...
            </p>
          </div>
        </section>
      )}

      {/* DESEMPATE NA SALA */}
      {estadoSala && estadoSala.fase === 'desempate' && estadoSala.desempate && (
        <section className="party-card bg-white p-6 text-center space-y-4">
          <Swords className="w-10 h-10 mx-auto text-[#BE185D]" />
          <h1 className="font-display text-2xl font-bold text-[#3B0764]">
            Empate no 1º lugar! (Rodada {estadoSala.desempate.rodadaNumero})
          </h1>
          <p className="text-sm font-bold text-[#5B21B6]">
            {estadoSala.desempate.finalistasIds.includes(participanteId)
              ? 'Você está na final! Responda em voz alta ou por escrito para o anfitrião.'
              : 'Os finalistas estão disputando o título de Detetive da Família com o anfitrião!'}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {estadoSala.participantes
              .filter((p) => estadoSala.desempate?.finalistasIds.includes(p.id))
              .map((f) => (
                <span
                  key={f.id}
                  className="rounded-full border-2 border-[#3B0764] bg-[#FFD60A] px-3 py-1 text-sm font-extrabold text-[#2E0249]"
                >
                  {f.nome}
                </span>
              ))}
          </div>
        </section>
      )}

      {/* RESULTADO FINAL NA SALA */}
      {estadoSala && estadoSala.fase === 'resultado' && (
        <div className="space-y-4">
          <section className="party-card card-amarelo p-6 text-center relative overflow-hidden space-y-3">
            <PartyBurst
              ativo={true}
              reduzirMovimento={reduzirMovimento}
              variante="vencedor"
            />
            <div className="relative z-20 space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-[#FF4FA3] px-3.5 py-1 text-xs font-black uppercase text-white">
                <Award className="w-4 h-4" /> Detetive da Família
              </div>
              <div className="flex justify-center">
                <div className="rounded-3xl border-4 border-[#3B0764] bg-white p-3">
                  <AvatarSticker
                    avatar={detectiveAvatar}
                    sizeClass="w-28 h-28"
                    animacao="celebrate"
                  />
                </div>
              </div>
              <h1 className="font-display text-3xl font-bold text-[#2E0249]">
                {vencedor?.nome ?? estadoSala.participantes[0]?.nome}
              </h1>
            </div>
          </section>

          <section className="party-card bg-white p-5 space-y-2.5">
            <h2 className="font-display text-xl font-bold text-[#3B0764]">
              Placar final
            </h2>
            {estadoSala.participantes.map((p, idx) => (
              <div
                key={p.id}
                className={`party-card-sm p-3 flex items-center justify-between ${
                  p.id === participanteId ? 'bg-[#FFD60A]' : 'bg-[#FFFDF7]'
                }`}
              >
                <span className="font-extrabold text-sm text-[#2E0249]">
                  {idx + 1}º {p.nome} {p.id === estadoSala.vencedorId ? '🏆' : ''}
                </span>
                <span className="font-black text-base text-[#3B0764]">
                  {p.pontos} pt{p.pontos === 1 ? '' : 's'}
                </span>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
