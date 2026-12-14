import { useEffect, useState } from 'react';
import StudyWithLogo from '../Components/StudyWithLogo';

const FEATURE_SLIDES = [
  {
    id: 'tasks',
    badge: 'Modül 01 · Görev Akışı',
    title: 'Günlük Çalışma ve Görev Planlama',
    desc: 'Ders, konu ve öncelik bazlı görevler oluşturun; durumlarını (Bekliyor, Devam Ediyor, Tamamlandı) tek dokunuşla güncelleyip filtreleyin.',
    highlights: ['Öncelik ve süre planlama', 'Ders & durum bazlı filtreleme', 'Anlık ilerleme yüzdesi'],
    previewTitle: 'Bugünkü Çalışma Akışı',
    previewItems: [
      { label: 'TYT Matematik · Türev Soru Çözümü', tag: 'Tamamlandı', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'AYT Fizik · Elektrik Alan Tekrarı', tag: 'Devam Ediyor', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
      { label: 'Paragraf Denemesi (30 Soru)', tag: 'Bekliyor', tone: 'bg-slate-100 text-slate-600 border-slate-200' },
    ],
  },
  {
    id: 'classes',
    badge: 'Modül 02 · Sınıf & Davet Kodu',
    title: 'Sınıf Oluşturma ve Kodla Katılım',
    desc: 'Öğretmenler branşlarına özel sınıflar açar; öğrenciler benzersiz sınıf davet kodu ile saniyeler içinde sınıfa dahil olur.',
    highlights: ['Tek tıkla sınıf davet kodu', 'Öğrenci ve grup yönetimi', 'Sınıf geneli tamamlama oranı'],
    previewTitle: '12-A Sayısal · Sınıf Kodu: SW-4829',
    previewItems: [
      { label: 'Aktif Öğrenci Sayısı: 28 Öğrenci', tag: 'Aktif Sınıf', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
      { label: 'Haftalık Ödev Tamamlama: %86', tag: '+12% Artış', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'Ortak Soru & Not Panosu', tag: '14 Paylaşım', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    ],
  },
  {
    id: 'homework',
    badge: 'Modül 03 · Ödev & Müfredat',
    title: 'Tekil ve Toplu Ödevlendirme',
    desc: 'Öğrencilere bireysel veya sınıf bazlı ödevler atayın; sınav müfredatındaki konu eksiklerini adım adım kapatın.',
    highlights: ['Son teslim tarihi takibi', 'Sınava özel konu ağacı', 'Teslim & kontrol durumu'],
    previewTitle: 'Atanan Ödevler & Konular',
    previewItems: [
      { label: 'Limit ve Süreklilik Test-4', tag: 'Teslim: Yarın', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
      { label: 'Organik Kimya Konu Özeti', tag: 'Teslim Edildi', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'Dil Bilgisi Karma Tarama', tag: 'İnceleniyor', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
    ],
  },
  {
    id: 'analytics',
    badge: 'Modül 04 · Deneme & Raporlar',
    title: 'Deneme Netleri ve Gelişim Analizi',
    desc: 'Deneme sınavı sonuçlarını kaydedin; ders bazlı doğru-yanlış-net değişimlerini ve haftalık çalışma raporlarını görüntüleyin.',
    highlights: ['Ders bazlı net karşılaştırma', 'Haftalık verimlilik özeti', 'Öğretmen-öğrenci ortak görünüm'],
    previewTitle: 'Son Deneme Özeti · Türkiye Geneli #3',
    previewItems: [
      { label: 'Toplam Net: 94.25 Net', tag: '+4.5 Net', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'Matematik: 35D · 3Y', tag: '34.25 Net', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
      { label: 'Fen Bilimleri: 18D · 2Y', tag: '17.50 Net', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    ],
  },
];

const ROLE_TABS = {
  student: {
    label: '🎓 Öğrenciler İçin',
    headline: 'Sınav Hedefine Uygun Kişisel Çalışma Düzeni',
    summary:
      'Kayıt olurken seçtiğin sınava (YKS, LGS, KPSS, ALES, YDS, DGS) göre günlük görevlerini planla, sınıf ödevlerini kaçırma ve deneme netlerini düzenli takip et.',
    cards: [
      { title: 'Sınav Odaklı Planlama', text: 'Hedef sınavına uygun ders ve konu dağılımıyla günlük görev listeni oluştur.' },
      { title: 'Sınıf Kodlarıyla Katılım', text: 'Öğretmenlerinin paylaştığı kodlarla sınıflara katıl, ödevlerini tek ekranda gör.' },
      { title: 'Deneme & İlerleme Takibi', text: 'Her deneme sonrası netlerini kaydet, güçlü ve gelişime açık derslerini izle.' },
    ],
  },
  teacher: {
    label: '👩‍🏫 Öğretmenler İçin',
    headline: 'Branş Bazlı Sınıf, Ödev ve Süreç Yönetimi',
    summary:
      'Branşına göre sınıflarını oluştur, öğrencilerini davet koduyla ekle, tekil veya toplu ödev ver ve öğrenci ilerlemelerini düzenli raporlarla takip et.',
    cards: [
      { title: 'Hızlı Sınıf Kurulumu', text: 'Saniyeler içinde sınıf aç ve otomatik üretilen davet kodunu öğrencilerinle paylaş.' },
      { title: 'Esnek Ödev Atama', text: 'Tüm sınıfa veya belirli öğrencilere konu ve teslim tarihi belirleyerek görev ata.' },
      { title: 'Gelişim Görünürlüğü', text: 'Öğrencilerin tamamladığı görevleri ve deneme performanslarını tek panelden izle.' },
    ],
  },
  group: {
    label: '👥 Çalışma Grupları',
    headline: 'Ortak Hedefler İçin Senkronize Ekip Akışı',
    summary:
      'Birlikte sınava hazırlanan arkadaş grupları veya etüt ekipleri için ortak görev takibi, not/soru paylaşımı ve düzenli motivasyon ortamı.',
    cards: [
      { title: 'Ortak Görev Havuzu', text: 'Grup hedeflerini paylaşın, kimin hangi konuyu tamamladığını şeffaf biçimde görün.' },
      { title: 'Not & İpucu Paylaşımı', text: 'Önemli formülleri, soru çözümlerini ve çalışma notlarını ekip içinde biriktirin.' },
      { title: 'Düzenli Ritim', text: 'Haftalık tamamlama oranlarıyla çalışma temposunu sürekli canlı tutun.' },
    ],
  },
};

const TICKER_ITEMS = [
  'Görev & Zaman Planlama',
  'Sınıf Davet Kodu Sistemi',
  'YKS · LGS · KPSS · ALES · YDS',
  'Tekil ve Toplu Ödev Atama',
  'Deneme Sınavı Net Analizi',
  'Branş Bazlı Öğretmen Paneli',
  'Müfredat ve Konu Takibi',
  'Ortak Not ve Soru Paylaşımı',
];

export default function LandingPage({ currentUser, onOpenAuth, onLogout }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [activeRole, setActiveRole] = useState('student');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (isPaused) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % FEATURE_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isPaused]);

  const currentSlide = FEATURE_SLIDES[activeSlide];
  const currentRoleData = ROLE_TABS[activeRole];

  const handlePrevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + FEATURE_SLIDES.length) % FEATURE_SLIDES.length);
  };

  const handleNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % FEATURE_SLIDES.length);
  };

  return (
    <div className="min-h-screen bg-[#F8FBFF] text-[#11243E] selection:bg-sky-200 selection:text-[#11243E]">
      {/* Üst Sabit Glass Menü */}
      <header
        className={`sticky top-0 z-30 transition-all duration-300 ${
          scrolled
            ? 'bg-white/85 backdrop-blur-md border-b border-sky-200/80 shadow-sm'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <a href="#top" className="focus:outline-none">
            <StudyWithLogo />
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#vitrin" className="hover:text-[#11243E] transition">
              Modüller
            </a>
            <a href="#roller" className="hover:text-[#11243E] transition">
              Kimler Kullanır?
            </a>
            <a href="#nasil-calisir" className="hover:text-[#11243E] transition">
              Nasıl İşler?
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {currentUser ? (
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-full bg-sky-100/80 border border-sky-300 text-xs font-semibold text-[#11243E]">
                  {currentUser.fullName || currentUser.username} ·{' '}
                  {currentUser.role === 'teacher' ? currentUser.branch : currentUser.exam}
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-4 py-2 rounded-full bg-white hover:bg-slate-50 text-xs font-semibold text-[#11243E] border border-slate-200 shadow-xs transition cursor-pointer"
                >
                  Çıkış Yap
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-4 py-2 rounded-full bg-white/90 hover:bg-white text-xs sm:text-sm font-semibold text-[#11243E] border border-sky-200 shadow-xs transition cursor-pointer"
                >
                  Giriş Yap
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-5 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-xs sm:text-sm font-semibold text-white shadow-sm shadow-blue-500/25 transition cursor-pointer"
                >
                  Kaydol
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Bölümü */}
      <section id="top" className="relative overflow-hidden pt-8 pb-16 md:pt-14 md:pb-24">
        {/* Arka Plan Yumuşak Işık Halkaları */}
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-gradient-to-tr from-sky-200/50 via-blue-100/40 to-transparent blur-3xl" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-sky-200 shadow-xs text-xs font-semibold text-[#1E40AF]">
              <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
              Öğrenci &amp; Öğretmen Çalışma Ekosistemi
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-[#11243E] leading-[1.12]">
              Planlı Çalışmanın En{' '}
              <span className="bg-gradient-to-r from-[#11243E] via-[#2563EB] to-[#38BDF8] bg-clip-text text-transparent">
                Akıcı ve Düzenli
              </span>{' '}
              Hali
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              StudyWith; sınav hazırlık görevlerini, sınıf davet kodlarını, bireysel ve toplu ödevleri ve deneme
              analizlerini tek bir modüler çalışma alanında bir araya getirir.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-7 py-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition cursor-pointer"
              >
                Ücretsiz Hesap Oluştur
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-7 py-3.5 rounded-full bg-white hover:bg-sky-50 text-sm font-semibold text-[#11243E] border border-sky-200 shadow-xs transition cursor-pointer"
              >
                Giriş Yap
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg">
              <div className="rounded-2xl bg-white/80 border border-sky-100 px-4 py-3">
                <span className="block text-base sm:text-lg font-extrabold text-[#11243E]">
                  Öğrenciler ve Öğretmenler
                </span>
                <span className="text-xs text-slate-500"></span>
              </div>
              <div className="rounded-2xl bg-white/80 border border-sky-100 px-4 py-3">
                <span className="block text-lg font-extrabold text-[#2563EB]">6+ Sınav</span>
                <span className="text-xs text-slate-500">TYT,AYT,YDT,KPSS</span>
              </div>
              <div className="rounded-2xl bg-white/80 border border-sky-100 px-4 py-3">
                <span className="block text-lg font-extrabold text-[#11243E]">%100</span>
                <span className="text-xs text-slate-500">Modüler Takip</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sürekli Kayan Bilgi Şeridi */}
      <div className="border-y border-sky-200/70 bg-white py-3.5 overflow-hidden">
        <div className="animate-marquee gap-4">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, index) => (
            <span
              key={`${item}-${index}`}
              className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-sky-50/80 border border-sky-100 text-xs font-semibold text-[#11243E] whitespace-nowrap"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Etkileşimli Kayan Vitrin (Modül Carousel) */}
      <section
        id="vitrin"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-20"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
              Modüler Yapı
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#11243E] mt-1">
              Sistemde Neler Yapılabilir?
            </h2>
          </div>

          {/* Modül Hızlı Geçiş Hapları + Oklar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevSlide}
              aria-label="Önceki modül"
              className="w-10 h-10 rounded-full bg-white hover:bg-sky-50 border border-sky-200 flex items-center justify-center text-[#11243E] font-bold shadow-xs transition cursor-pointer"
            >
              ←
            </button>
            <button
              type="button"
              onClick={handleNextSlide}
              aria-label="Sonraki modül"
              className="w-10 h-10 rounded-full bg-white hover:bg-sky-50 border border-sky-200 flex items-center justify-center text-[#11243E] font-bold shadow-xs transition cursor-pointer"
            >
              →
            </button>
          </div>
        </div>

        {/* Kaydırılabilir Üst Sekme Çubuğu */}
        <div className="flex gap-2 overflow-x-auto pb-3 mb-6">
          {FEATURE_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setActiveSlide(idx)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeSlide === idx
                  ? 'bg-[#11243E] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-sky-100 hover:border-sky-300'
              }`}
            >
              {slide.badge}
            </button>
          ))}
        </div>

        {/* Aktif Slayt Kartı */}
        <div className="rounded-3xl bg-white border border-sky-200/80 shadow-lg shadow-sky-900/5 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center transition-all duration-300">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-block px-3 py-1 rounded-full bg-sky-100/80 text-xs font-bold text-[#1E40AF]">
              {currentSlide.badge}
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#11243E]">
              {currentSlide.title}
            </h3>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {currentSlide.desc}
            </p>

            <ul className="space-y-2.5 pt-1">
              {currentSlide.highlights.map((point) => (
                <li key={point} className="flex items-center gap-2.5 text-sm font-medium text-[#11243E]">
                  <span className="w-5 h-5 rounded-full bg-sky-100 text-[#2563EB] flex items-center justify-center text-xs font-bold">
                    ✓
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>

          {/* Sağ Modül Canlı Önizleme Kutusu */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-gradient-to-b from-sky-50/90 to-white border border-sky-200/80 p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center justify-between border-b border-sky-100 pb-3">
                <span className="text-xs font-bold text-[#11243E]">{currentSlide.previewTitle}</span>
                <div className="flex items-center gap-1.5">
                  {FEATURE_SLIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Slayt ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        activeSlide === idx ? 'w-6 bg-[#2563EB]' : 'w-2 bg-sky-200'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {currentSlide.previewItems.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white border border-sky-100 px-4 py-3 shadow-2xs"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-[#11243E]">{row.label}</span>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${row.tone}`}>
                      {row.tag}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Kimler, Ne İçin Kullanır? (Kayan Sekmeli Modüler Alan) */}
      <section id="roller" className="bg-white border-y border-sky-100 py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
              Kullanım Senaryoları
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#11243E] mt-1">
              Kimler, Ne İçin Kullanır?
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Rolünü seçerek StudyWith’in senin çalışma düzenine nasıl uyum sağladığını incele.
            </p>
          </div>

          {/* Rol Seçici Sekmeler */}
          <div className="flex justify-center mb-10">
            <div className="inline-flex flex-wrap justify-center gap-1.5 p-1.5 rounded-full bg-sky-50 border border-sky-200/80">
              {Object.entries(ROLE_TABS).map(([key, role]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveRole(key)}
                  className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                    activeRole === key
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-[#11243E]/75 hover:text-[#11243E]'
                  }`}
                >
                  {role.label}
                </button>
              ))}
            </div>
          </div>

          {/* Seçili Rolün Modüler İçeriği */}
          <div className="rounded-3xl bg-[#F8FBFF] border border-sky-200/80 p-6 sm:p-10 space-y-8">
            <div className="max-w-3xl">
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#11243E]">
                {currentRoleData.headline}
              </h3>
              <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
                {currentRoleData.summary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {currentRoleData.cards.map((card, i) => (
                <div
                  key={card.title}
                  className="rounded-2xl bg-white border border-sky-100 p-6 shadow-xs hover:shadow-md hover:border-sky-300 transition"
                >
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-sky-100 text-xs font-extrabold text-[#2563EB] mb-4">
                    0{i + 1}
                  </span>
                  <h4 className="text-base font-bold text-[#11243E] mb-2">{card.title}</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">{card.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Nasıl İşler + Alt Çağrı Alanı */}
      <section id="nasil-calisir" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-20">
        <div className="rounded-3xl bg-gradient-to-r from-[#11243E] via-[#1E3A8A] to-[#2563EB] p-8 sm:p-12 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-xl shadow-blue-900/15">
          <div className="space-y-3 max-w-xl">
            <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-xs font-semibold text-sky-200">
              3 Adımda Başla
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Hesabını Oluştur, Çalışma Alanını Hemen Kur
            </h2>
            <p className="text-sm text-sky-100/90 leading-relaxed">
              Öğrenci olarak hedef sınavını seç veya öğretmen olarak branşını belirle; giriş yaptıktan sonra görev,
              sınıf ve ödev panellerin anında hazır olsun.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-6 py-3.5 rounded-full bg-white hover:bg-sky-50 text-sm font-bold text-[#11243E] shadow-md transition cursor-pointer"
            >
              Kaydol ve Başla
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/20 text-sm font-semibold text-white border border-white/25 transition cursor-pointer"
            >
              Giriş Yap
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}