const CONFETES = [
  { left: '8%', color: '#FFD60A', delay: '0ms', size: 12, shape: 'rounded-sm' },
  { left: '16%', color: '#FF3B9A', delay: '90ms', size: 10, shape: 'rounded-full' },
  { left: '25%', color: '#2EE6D6', delay: '40ms', size: 13, shape: 'rounded-sm' },
  { left: '34%', color: '#C77DFF', delay: '140ms', size: 11, shape: 'rounded-full' },
  { left: '43%', color: '#FFD60A', delay: '60ms', size: 14, shape: 'rounded-sm' },
  { left: '52%', color: '#FF3B9A', delay: '110ms', size: 12, shape: 'rounded-full' },
  { left: '61%', color: '#2EE6D6', delay: '20ms', size: 10, shape: 'rounded-sm' },
  { left: '70%', color: '#5B21B6', delay: '160ms', size: 12, shape: 'rounded-full' },
  { left: '79%', color: '#FFD60A', delay: '75ms', size: 13, shape: 'rounded-sm' },
  { left: '88%', color: '#FF3B9A', delay: '125ms', size: 11, shape: 'rounded-full' },
  { left: '94%', color: '#2EE6D6', delay: '50ms', size: 10, shape: 'rounded-sm' },
];

interface PartyBurstProps {
  ativo: boolean;
  reduzirMovimento?: boolean;
  variante?: 'acerto' | 'vencedor';
}

export function PartyBurst({
  ativo,
  reduzirMovimento = false,
  variante = 'acerto',
}: PartyBurstProps) {
  if (!ativo || reduzirMovimento) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-10"
    >
      <div
        className={`anim-burst-ring absolute left-1/2 top-16 -translate-x-1/2 w-40 h-40 rounded-full border-4 ${
          variante === 'vencedor' ? 'border-[#FFD60A]' : 'border-[#FF3B9A]'
        }`}
      />
      {CONFETES.map((item, idx) => (
        <span
          key={idx}
          className={`anim-confetti absolute top-2 ${item.shape}`}
          style={{
            left: item.left,
            width: `${item.size}px`,
            height: `${item.size}px`,
            backgroundColor: item.color,
            border: '2px solid #3B0764',
            animationDelay: item.delay,
          }}
        />
      ))}
    </div>
  );
}
