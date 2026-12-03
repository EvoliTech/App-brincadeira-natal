import type { AvatarItem } from '../types/game';

export type AvatarAnimacao =
  | 'none'
  | 'idle'
  | 'selected'
  | 'reveal'
  | 'wrong'
  | 'celebrate';

interface AvatarStickerProps {
  avatar?: AvatarItem;
  alt?: string;
  sizeClass?: string;
  animacao?: AvatarAnimacao;
  delayMs?: number;
  className?: string;
}

const ANIM_CLASS: Record<AvatarAnimacao, string> = {
  none: '',
  idle: 'anim-avatar-idle',
  selected: 'anim-avatar-selected',
  reveal: 'anim-avatar-reveal',
  wrong: 'anim-avatar-wrong',
  celebrate: 'anim-avatar-celebrate',
};

export function AvatarSticker({
  avatar,
  alt,
  sizeClass = 'w-20 h-20',
  animacao = 'none',
  delayMs = 0,
  className = '',
}: AvatarStickerProps) {
  const src = avatar?.caminho ?? '/avatares/tio-detetive.png';
  const label = alt ?? avatar?.nome ?? 'Figurinha da família';

  return (
    <img
      src={src}
      alt={label}
      loading="lazy"
      draggable={false}
      style={delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
      className={`object-contain select-none pointer-events-none drop-shadow-[0_3px_0_rgba(59,7,100,0.28)] ${sizeClass} ${ANIM_CLASS[animacao]} ${className}`}
    />
  );
}
