'use client';
import { useState, useEffect } from 'react';

export default function CatalogUI({ items }: { items: any[] }) {
  const [activeTab, setActiveTab] = useState<'tv' | 'movie'>('tv');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  
  const [details, setDetails] = useState<any | null>(null);
  const [episodesData, setEpisodesData] = useState<any>({});
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState<any | null>(null);
  
  const [showFiles, setShowFiles] = useState(false);

  const filteredItems = items.filter((item) => item.type === activeTab);

  // 1. ADIM: Filme/Diziye tıklandığında ana detayları çek
  useEffect(() => {
    if (selectedItem?.tmdbId) {
      setDetails(null);
      setEpisodesData({});
      setSelectedSeason(null);
      setSelectedEpisode(null);
      setShowFiles(false);
      
      // DİKKAT: 'aggregate_credits' ekledik! Artık Dark gibi dizilerde tek 1 kişi değil tüm kadro gelecek!
      const url = `https://api.themoviedb.org/3/${selectedItem.type}/${selectedItem.tmdbId}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&language=tr-TR&append_to_response=credits,aggregate_credits`;
      
      fetch(url)
        .then((res) => res.json())
        .then((data) => {
          setDetails(data);
          
          if (selectedItem.type === 'tv') {
            // TMDB'deki tüm sezonlar YERİNE, SADECE BİZİM DOSYAMIZDA OLAN SEZONLARI listeliyoruz
            const seasonsInFiles = new Set<number>();
            selectedItem.files.forEach((f: any) => {
              const sMatch = f.name.match(/S(\d{1,2})/i) || f.name.match(/Season\s*(\d+)/i);
              if (sMatch) seasonsInFiles.add(parseInt(sMatch[1]));
            });
            
            const sortedSeasons = Array.from(seasonsInFiles).sort((a, b) => a - b);
            if (sortedSeasons.length > 0) {
              setSelectedSeason(sortedSeasons[0]);
            }
          }
        })
        .catch((err) => console.error("Detay çekilemedi", err));
        
    } else {
      setDetails(null);
      setEpisodesData({});
    }
  }, [selectedItem]);

  // DOSYALARI GRUPLAMA (SADECE VAR OLANLARI GÖSTERMEK İÇİN)
  const groupedFiles: Record<string, any[]> = {};
  if (selectedItem) {
    selectedItem.files.forEach((f: any) => {
      let s = null;
      let e = null;
      
      const seMatch = f.name.match(/S(\d{1,2})\s*E(\d{1,2})/i);
      if (seMatch) {
        s = parseInt(seMatch[1]);
        e = parseInt(seMatch[2]);
      } else {
        const sMatch = f.name.match(/S(\d{1,2})/i) || f.name.match(/Season\s*(\d+)/i);
        const eMatch = f.name.match(/E(\d{1,2})/i) || f.name.match(/Episode\s*(\d+)/i) || f.name.match(/Bölüm\s*(\d+)/i);
        if (sMatch) s = parseInt(sMatch[1]);
        if (eMatch) e = parseInt(eMatch[1]);
      }

      if (s !== null) {
        if (!groupedFiles[s]) groupedFiles[s] = [];
        groupedFiles[s].push({ file: f, season: s, episode: e || 0 });
      } else {
        if (!groupedFiles['other']) groupedFiles['other'] = [];
        groupedFiles['other'].push({ file: f, season: 0, episode: 0 });
      }
    });
  }

  // Sahip olduğumuz sezonları numaraya göre sıralıyoruz
  const availableSeasons = Object.keys(groupedFiles)
    .filter(k => k !== 'other')
    .map(Number)
    .sort((a, b) => a - b);

  // 2. ADIM: Seçili Sezon değiştiğinde sadece o sezonun verisini çek ve ilk bölümü aç
  useEffect(() => {
    if (selectedItem?.type === 'tv' && selectedSeason !== null) {
      if (!episodesData[selectedSeason]) {
        const url = `https://api.themoviedb.org/3/tv/${selectedItem.tmdbId}/season/${selectedSeason}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&language=tr-TR`;
        
        fetch(url)
          .then((res) => res.json())
          .then((data) => {
            setEpisodesData((prev: any) => ({ ...prev, [selectedSeason]: data }));
            
            // TMDB'deki 1. bölümü değil, KLASÖRÜNDEKİ en düşük numaralı bölümü otomatik aç
            if (groupedFiles[selectedSeason] && groupedFiles[selectedSeason].length > 0) {
              const minEpNum = Math.min(...groupedFiles[selectedSeason].map(x => x.episode));
              const matchedEp = data.episodes?.find((ep:any) => ep.episode_number === minEpNum);
              
              if (matchedEp) {
                setSelectedEpisode(matchedEp);
              } else {
                // Eğer TMDB o bölümü bulamazsa bile bizim dosyamız sağ ekranda kalsın
                const fallbackFile = groupedFiles[selectedSeason].find(x => x.episode === minEpNum);
                setSelectedEpisode({ _fallback: true, episode_number: minEpNum, file: fallbackFile?.file });
              }
            }
          })
          .catch((err) => console.error("Bölüm bilgileri çekilemedi", err));
      } else {
        // Zaten yüklüyse, listemizdeki en küçük numaralı bölümü bul ve aç
        if (groupedFiles[selectedSeason] && groupedFiles[selectedSeason].length > 0) {
          const minEpNum = Math.min(...groupedFiles[selectedSeason].map(x => x.episode));
          const data = episodesData[selectedSeason];
          const matchedEp = data.episodes?.find((ep:any) => ep.episode_number === minEpNum);
          if (matchedEp) setSelectedEpisode(matchedEp);
        }
      }
    }
  }, [selectedSeason, selectedItem, episodesData]);

  // TV dizilerinde aggregate_credits (geniş kadro), filmlerde normal cast
  const castList = details?.aggregate_credits?.cast || details?.credits?.cast || [];

  return (
    <main className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-center mb-10 border-b border-gray-800 pb-6">
          <h1 className="text-4xl font-bold text-red-600 tracking-wider mb-4 md:mb-0">LEONA</h1>
          
          <div className="flex space-x-2 bg-gray-800 p-1.5 rounded-lg shadow-inner">
            <button 
              onClick={() => setActiveTab('tv')}
              className={`px-8 py-2.5 rounded-md font-semibold transition-all duration-300 ${activeTab === 'tv' ? 'bg-red-600 text-white shadow-lg scale-105' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
            >
              Diziler
            </button>
            <button 
              onClick={() => setActiveTab('movie')}
              className={`px-8 py-2.5 rounded-md font-semibold transition-all duration-300 ${activeTab === 'movie' ? 'bg-red-600 text-white shadow-lg scale-105' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
            >
              Filmler
            </button>
          </div>
        </div>
        
        {/* VİTRİN KISMI */}
        {filteredItems.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-gray-500 text-xl">Bu kategoride içerik bulunamadı.</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-8">
            {filteredItems.map((item) => (
              <div 
                key={item.id} 
                onClick={() => setSelectedItem(item)} 
                className="bg-gray-800 rounded-xl overflow-hidden shadow-2xl hover:scale-105 transition-all duration-300 flex flex-col cursor-pointer relative"
              >
                {item.files.length > 1 && (
                  <div className="absolute top-3 right-3 bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-md z-10 shadow-lg">
                    {item.files.length} Dosya
                  </div>
                )}

                <div className="aspect-[2/3] bg-gray-700 relative w-full overflow-hidden">
                  {item.poster_path ? (
                    <img src={`https://image.tmdb.org/t/p/w500${item.poster_path}`} alt={item.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-500 text-center p-4">Afiş Bulunamadı<br/>{item.title}</div>
                  )}
                </div>
                
                <div className="p-5 flex-1 flex flex-col justify-between bg-gradient-to-b from-gray-800 to-gray-900">
                  <h2 className="font-bold text-lg line-clamp-1 mb-2 text-gray-100" title={item.title}>{item.title}</h2>
                  <div className="flex justify-between items-center text-sm font-medium">
                    <span className="text-gray-400 bg-gray-800/50 px-2 py-0.5 rounded border border-gray-700">{item.year}</span>
                    {item.vote_average > 0 && <span className="text-yellow-500">★ {item.vote_average.toFixed(1)}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AÇILIR PENCERE (Modal) */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-4 md:p-8">
          <div className="bg-gray-900 rounded-2xl shadow-2xl w-full max-w-[90rem] h-[95vh] flex flex-col relative border border-gray-700">
            
            <button 
              onClick={() => setSelectedItem(null)}
              className="absolute top-4 right-4 bg-gray-800 hover:bg-red-600 text-white rounded-full w-12 h-12 flex items-center justify-center text-2xl transition-all z-20"
            >
              ✕
            </button>

            <div className="flex flex-col md:flex-row h-full overflow-y-auto">
              
              {/* SOL PANEL: Büyük Afiş ve Orijinal Dosyalar */}
              <div className="w-full md:w-1/3 lg:w-1/4 p-6 bg-gray-900/50 flex flex-col gap-6">
                <div className="w-full aspect-[2/3] rounded-xl overflow-hidden shadow-lg border border-gray-800">
                  {selectedItem.poster_path ? (
                    <img src={`https://image.tmdb.org/t/p/w780${selectedItem.poster_path}`} className="w-full h-full object-cover" alt="Poster" />
                  ) : (
                    <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-500">Afiş Yok</div>
                  )}
                </div>

                {/* ORİJİNAL DOSYALAR AKORDEONU */}
                <div className="bg-gray-800 rounded-xl overflow-hidden border border-gray-700">
                  <button 
                    onClick={() => setShowFiles(!showFiles)}
                    className="w-full p-4 flex justify-between items-center text-left hover:bg-gray-700 transition-colors"
                  >
                    <div>
                      <span className="text-gray-300 font-bold block">Orijinal Dosyalar</span>
                      <span className="text-xs text-gray-500">{selectedItem.files.length} Dosya Tespit Edildi</span>
                    </div>
                    <span className="text-xl text-gray-400">{showFiles ? '▲' : '▼'}</span>
                  </button>
                  
                  {showFiles && (
                    <div className="p-4 bg-black/40 border-t border-gray-700 max-h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600">
                      {selectedItem.files.map((f: any, idx: number) => (
                        <div key={idx} className="text-xs font-mono text-gray-400 mb-2 pb-2 border-b border-gray-800/50 break-all last:border-0 last:mb-0 last:pb-0">
                          {f.name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* SAĞ PANEL: Genel Bilgiler, Oyuncular ve Bölüm Tarayıcısı */}
              <div className="w-full md:w-2/3 lg:w-3/4 p-6 md:p-8 flex flex-col">
                <h2 className="text-4xl md:text-5xl font-extrabold mb-3 text-white">{selectedItem.title}</h2>
                <div className="flex items-center space-x-4 text-sm mb-8 font-medium">
                  <span className="text-gray-300 bg-gray-800 px-3 py-1 rounded-md">{selectedItem.year}</span>
                  <span className="text-yellow-500 bg-yellow-500/10 px-3 py-1 rounded-md flex items-center gap-1">
                    ★ IMDB: {selectedItem.vote_average.toFixed(1)}
                  </span>
                  <span className="text-red-400 font-bold border border-red-500/30 px-3 py-1 rounded-md">
                    {selectedItem.type === 'tv' ? 'DİZİ' : 'FİLM'}
                  </span>
                </div>

                <p className="text-gray-300 mb-8 text-lg leading-relaxed max-w-5xl">
                  {details?.overview || selectedItem.overview}
                </p>

                {/* ANA OYUNCULAR (Tüm Ekip) */}
                <div className="mb-10">
                  <h3 className="text-xl font-bold mb-4 text-red-500">Oyuncular Kadrosu</h3>
                  {!details ? (
                    <div className="text-gray-500 animate-pulse">Yükleniyor...</div>
                  ) : (
                    <div className="flex overflow-x-auto space-x-4 pb-4 scrollbar-thin scrollbar-thumb-gray-700">
                      {castList.slice(0, 15).map((actor: any) => {
                        // TV dizilerinde rol bilgisi roles array'i içinde gelir
                        const characterName = actor.character || (actor.roles && actor.roles.length > 0 ? actor.roles[0].character : '');
                        
                        return (
                          <div key={actor.id} className="flex flex-col items-center flex-shrink-0 w-24">
                            <img 
                              src={actor.profile_path ? `https://image.tmdb.org/t/p/w185${actor.profile_path}` : 'https://via.placeholder.com/150'} 
                              alt={actor.name} 
                              className="w-20 h-20 rounded-full object-cover mb-2 border-2 border-gray-700"
                            />
                            <span className="text-xs text-center text-gray-300 font-medium leading-tight mb-1">{actor.name}</span>
                            <span className="text-[10px] text-center text-gray-500 line-clamp-2">{characterName}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* PLEX TARZI BÖLÜM TARAYICISI (Sadece Diziler İçin ve Sadece Var Olan Dosyalar) */}
                {selectedItem.type === 'tv' && availableSeasons.length > 0 && (
                  <div className="flex-1 flex flex-col min-h-[500px] border-t border-gray-800 pt-8 mt-auto">
                    <h3 className="text-2xl font-bold mb-6 text-white">Bölüm Rehberi</h3>
                    
                    {/* SEZON SEKMELERİ (Sadece bizde dosyası olan sezonlar görünür) */}
                    <div className="flex space-x-3 overflow-x-auto mb-6 scrollbar-thin pb-2">
                      {availableSeasons.map((sNum: number) => (
                        <button
                          key={sNum}
                          onClick={() => setSelectedSeason(sNum)}
                          className={`px-5 py-2.5 rounded-lg font-bold whitespace-nowrap transition-colors ${selectedSeason === sNum ? 'bg-gray-100 text-black' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                        >
                          Sezon {sNum}
                        </button>
                      ))}
                    </div>

                    {/* 2 PANELLİ BÖLÜM GÖRÜNÜMÜ */}
                    {selectedSeason !== null && groupedFiles[selectedSeason] && (
                      <div className="flex flex-col md:flex-row gap-6 bg-black/40 rounded-2xl border border-gray-800 overflow-hidden flex-1">
                        
                        {/* SOL: Bölüm Listesi (Sadece bizdeki bölümler listelenir) */}
                        <div className="w-full md:w-1/3 lg:w-1/4 bg-gray-900/80 overflow-y-auto max-h-[600px] scrollbar-thin scrollbar-thumb-gray-700">
                          {groupedFiles[selectedSeason].sort((a, b) => a.episode - b.episode).map((item: any, idx: number) => {
                            
                            // TMDB'deki bölüm bilgisini eşleştir
                            const epData = episodesData[selectedSeason]?.episodes?.find((e: any) => e.episode_number === item.episode);
                            const epNum = item.episode || '?';
                            const epName = epData?.name || `Bölüm ${epNum}`;

                            return (
                              <button
                                key={item.file.id || idx}
                                onClick={() => setSelectedEpisode(epData || { _fallback: true, episode_number: epNum, file: item.file })}
                                className={`w-full text-left p-4 border-b border-gray-800/50 transition-colors ${selectedEpisode?.episode_number === item.episode ? 'bg-gray-800 border-l-4 border-l-red-600' : 'hover:bg-gray-800/50 border-l-4 border-l-transparent'}`}
                              >
                                <div className={`font-bold ${selectedEpisode?.episode_number === item.episode ? 'text-white' : 'text-gray-300'}`}>
                                  {epNum}. Bölüm
                                </div>
                                <div className="text-xs text-gray-500 truncate mt-1">{epName}</div>
                              </button>
                            )
                          })}
                        </div>

                        {/* SAĞ: Seçili Bölümün Detayları */}
                        <div className="w-full md:w-2/3 lg:w-3/4 p-6 overflow-y-auto max-h-[600px] scrollbar-thin">
                          {selectedEpisode ? (
                            <div>
                              {selectedEpisode._fallback ? (
                                // TMDB'de bölüm bulunamazsa bizim dosya bilgisini göster
                                <div className="flex flex-col items-center justify-center h-64 text-center">
                                  <h4 className="text-3xl font-bold text-white mb-3">{selectedEpisode.episode_number}. Bölüm</h4>
                                  <p className="text-gray-400 mb-6">TMDB veritabanında bu bölüme ait özel bir bilgi bulunamadı.</p>
                                  <div className="text-xs font-mono text-gray-500 bg-gray-800 p-3 rounded-lg max-w-full break-all border border-gray-700">
                                    Dosya: {selectedEpisode.file?.name}
                                  </div>
                                </div>
                              ) : (
                                // TMDB'de bölüm bulunursa tam detayları göster
                                <div>
                                  <div className="w-full h-48 md:h-72 bg-gray-800 rounded-xl mb-6 overflow-hidden relative border border-gray-700">
                                    {selectedEpisode.still_path ? (
                                      <img src={`https://image.tmdb.org/t/p/original${selectedEpisode.still_path}`} className="w-full h-full object-cover" alt="Episode Still" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-gray-600 text-lg">Görsel Yok</div>
                                    )}
                                  </div>
                                  
                                  <h4 className="text-3xl font-bold text-white mb-3">
                                    <span className="text-gray-500 mr-2">{selectedEpisode.episode_number}.</span> 
                                    {selectedEpisode.name}
                                  </h4>
                                  
                                  <div className="flex gap-3 text-sm text-gray-400 mb-6 font-mono bg-gray-800/50 inline-flex px-3 py-1.5 rounded-lg border border-gray-800">
                                    <span>Puan: {selectedEpisode.vote_average?.toFixed(1) || '-'}</span>
                                    <span>•</span>
                                    <span>Tarih: {selectedEpisode.air_date || 'Belirtilmemiş'}</span>
                                    <span>•</span>
                                    <span>Süre: {selectedEpisode.runtime ? `${selectedEpisode.runtime} Dk.` : '?'}</span>
                                  </div>
                                  
                                  <p className="text-gray-300 leading-relaxed text-lg mb-8">
                                    {selectedEpisode.overview || 'Bu bölüm için özet bulunmamaktadır.'}
                                  </p>
                                  
                                  {/* BÖLÜM OYUNCULARI (Konuklar) */}
                                  <div className="mt-8 border-t border-gray-800 pt-6">
                                    <h5 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">Bu Bölümdeki Konuklar</h5>
                                    {selectedEpisode.guest_stars && selectedEpisode.guest_stars.length > 0 ? (
                                      <div className="flex space-x-4 overflow-x-auto pb-2 scrollbar-thin">
                                        {selectedEpisode.guest_stars.map((actor: any) => (
                                          <div key={actor.id} className="flex items-center gap-3 bg-gray-800/80 rounded-full pr-4 border border-gray-700 shrink-0">
                                            <img src={actor.profile_path ? `https://image.tmdb.org/t/p/w185${actor.profile_path}` : 'https://via.placeholder.com/150'} className="w-10 h-10 rounded-full object-cover" />
                                            <div className="flex flex-col py-1">
                                              <span className="text-xs font-bold text-gray-200 leading-none">{actor.name}</span>
                                              <span className="text-[10px] text-gray-500 mt-1">{actor.character}</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <p className="text-xs text-gray-600 italic">TMDB'de bu bölüm için konuk oyuncu bilgisi girilmemiş.</p>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center justify-center h-full text-gray-600 text-lg">
                              Sol taraftan bir bölüm seçin
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}