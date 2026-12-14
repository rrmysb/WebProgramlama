export default function StudyWithLogo({ size = 'md', showTagline = false }) {
  const iconDimensions = size === 'lg' ? 'w-14 h-12' : 'w-11 h-9';
  const textSize = size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none group">
      {/* Açık Kitap + Tik İkonu (Gönderilen Logoya Birebir Uyumlu) */}
      <svg
        viewBox="0 0 120 96"
        className={`${iconDimensions} shrink-0 transition-transform duration-300 group-hover:scale-105`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="swPageLeft" x1="20" y1="18" x2="60" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>
          <linearGradient id="swPageRight" x1="60" y1="20" x2="100" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F0F9FF" />
            <stop offset="100%" stopColor="#7DD3FC" />
          </linearGradient>
          <linearGradient id="swCheckGrad" x1="38" y1="54" x2="104" y2="14" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7DD3FC" />
            <stop offset="55%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>
        </defs>

        {/* Dış Mavi Cilt Yaprakları */}
        <path
          d="M14 28L22 25V73C36 71 49 74 60 80C71 74 84 71 98 73V25L106 28V79C89 77 73 80 60 87C47 80 31 77 14 79V28Z"
          fill="#7DD3FC"
          stroke="#163254"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Üst Perspektif Sayfa Kemeri */}
        <path
          d="M27 20L60 8L85 17L60 28L27 20Z"
          fill="url(#swPageLeft)"
          stroke="#163254"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Sol İç Sayfa */}
        <path
          d="M22 21C36 20 49 24 60 31V79C49 73 36 70 22 71V21Z"
          fill="#FFFFFF"
          stroke="#163254"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Sağ İç Sayfa */}
        <path
          d="M98 28C84 26 71 29 60 35V79C71 73 84 70 98 71V28Z"
          fill="url(#swPageRight)"
          stroke="#163254"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Kitabın Üzerinden Taşan Büyük Tik İşareti */}
        <path
          d="M40 53L55 68L104 20L96 12L55 52L48 45L40 53Z"
          fill="url(#swCheckGrad)"
          stroke="#163254"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
      </svg>

      {/* Marka Tipografisi: Study (Lacivert) + With (Mavi) */}
      <div className="leading-none">
        <span className={`${textSize} font-extrabold tracking-tight text-[#11243E]`}>
          Study<span className="text-[#3B82F6]">With</span>
        </span>
        {showTagline && (
          <span className="block text-[11px] font-medium text-slate-500 mt-1">
            Akıllı Çalışma &amp; Görev Ekosistemi
          </span>
        )}
      </div>
    </div>
  );
}