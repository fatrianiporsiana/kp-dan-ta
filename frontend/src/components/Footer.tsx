interface FooterProps {
  className?: string;
  highlightBrand?: boolean;
}

export function Footer({ className = '', highlightBrand = false }: FooterProps) {
  return (
    <footer className={`text-slate-500 text-center text-xs py-3 ${className}`}>
      © Made with love in{' '}
      <span className={highlightBrand ? 'font-semibold text-[#25489e]' : undefined}>
        Informatika
      </span>
    </footer>
  );
}