'use client';
import { useState, useEffect } from 'react';

const cleanTitle = (rawTitle: string) => {
  if (!rawTitle) return '';
  return rawTitle
    .replace(/\.(mp4|mkv|avi)$/i, '')
    .replace(/\./g, ' ')
    .trim();
};

// YENİ: Kendi Linkimizi Üreten Jeneratörümüz
const getPlayLink = (file: any) => {
  if (!file) return null;
  if (file.webViewLink) return file.webViewLink; // Eğer link varsa direkt kullan
  if (file.id) return `https://drive.google.com/file/d/${file.id}/view`; // Link düşmüş ama ID gelmişse, biz üretiriz!
  return null; // İkisi de yoksa yolda tamamen kaybolmuş demektir
};

export default function CatalogUI({ items }: { items: any[] }) {
  const [activeTab, setActiveTab] = useState<'tv' | 'movie'>('tv');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [hideMissing, setHideMissing] = useState(false);
  const [details, setDetails] = useState<any | null>(null);
  const [episodesData, setEpisodesData] = useState<any>({});
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState<any | null>(null);
  const [showFiles, setShowFiles] = useState(false);

  const filteredItems = items.filter((item) => {
    if (item.type !== activeTab) return false;
    if (hideMissing && !item.poster_path) return false;
    return true;
  });

  useEffect(() => {
    if (selectedItem?.tmdbId) {
      setDetails(null);
      setEpisodesData({});
      setSelectedSeason(null);
      setSelectedEpisode(null);
      setShowFiles(false);
      
      const url = `https://api.themoviedb.org/3/${selectedItem.type}/${selectedItem.tmdbId}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&language=tr-TR&append_to_response=credits,aggregate_credits`;
      
      fetch(url)
        .then((res) => res.json())
        .then((data) => {
          setDetails(data);
          
          if (selectedItem.type === 'tv') {
            const seasonsInFiles = new Set<number>();
            if (selectedItem.files) {
              selectedItem.files.forEach((f: any) => {
                const sMatch = f.name.match(/S(\d{1,2})/i) || f.name.match(/Season\s*(\d+)/i);
                if (sMatch) seasonsInFiles.add(parseInt(sMatch[1]));
              });
            }
            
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

  const groupedFiles: Record<string, any[]> = {};
  if (selectedItem && selectedItem.files) {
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

  const availableSeasons = Object.keys(groupedFiles)
    .filter(k => k !== 'other')
    .map(Number)
    .sort((a, b) => a - b);

  useEffect(() => {
    if (selectedItem?.type === 'tv' && selectedSeason !== null) {
      if (!episodesData[selectedSeason]) {
        const url = `https://api.themoviedb.org/3/tv/${selectedItem.tmdbId}/season/${selectedSeason}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&language=tr-TR`;
        
        fetch(url)
          .then((res) => res.json())
          .then((data) => {
            setEpisodesData((prev: any) => ({ ...prev, [selectedSeason]: data }));
            
            if (groupedFiles[selectedSeason] && groupedFiles[selectedSeason].length > 0) {
              const minEpNum = Math.min(...groupedFiles[selectedSeason].map(x => x.episode));
              const matchedEp = data.episodes?.find((ep:any) => ep.episode_number === minEpNum);
              
              if (matchedEp) {
                setSelectedEpisode(matchedEp);
              } else {
                const fallbackFile = groupedFiles[selectedSeason].find(x => x.episode === minEpNum);
                setSelectedEpisode({ _fallback: true, episode_number: minEpNum, file: fallbackFile?.file });
              }
            }
          })
          .catch((err) => console.error("Bölüm bilgileri çekilemedi", err));
      } else {
        if (groupedFiles[selectedSeason] && groupedFiles[selectedSeason].length > 0) {
          const minEpNum = Math.min(...groupedFiles[selectedSeason].map(x => x.episode));
          const data = episodesData[selectedSeason];
          const matchedEp = data.episodes?.find((ep:any) => ep.episode_number === minEpNum);
          if (matchedEp) setSelectedEpisode(matchedEp);
        }
      }
    }
  }, [selectedSeason, selectedItem, episodesData]);

  const castList = details?.aggregate_credits?.cast || details?.credits?.cast || [];

  return (
    <main className="min-h-screen bg-gray-900 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-center mb-10 border-b border-gray-800 pb-6 gap-4">
          <h1 className="text-4xl font-bold text-red-600 tracking-wider">LEONA</h1>
          
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <button 
              onClick={() => setHideMissing(!hideMissing)}
              className={`px-4 py-2 text-sm rounded-md font-medium border transition-all duration-300 flex items-center gap-2 ${
                hideMissing 
                  ? 'bg-green-600/20 text-green-400 border-green-600/30 shadow-[0_0_10px_rgba(34,197,94,0.2)]' 
                  : 'bg-transparent text-gray-500 border-gray-700 hover:text-gray-300 hover:border-gray-500'
              }`}
            >
              <div className={`w-2 h-2 rounded-full ${hideMissing ? 'bg-green-500' : 'bg-gray-600'}`}></div>
              {hideMissing ? 'Kusursuz Görünüm Aktif' : 'Tümünü Göster'}
            </button>

            <div className="flex space-x-2 bg-gray-800 p-1.5 rounded-lg shadow-inner">
              <button 
                onClick={() => setActiveTab('tv')}
                className={`px-6 py-2 rounded-md font-semibold transition-all duration-300 ${activeTab === 'tv' ? 'bg-red-600 text-white shadow-lg scale-105' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
              >
                Diziler
              </button>
              <button 
                onClick={() => setActiveTab('movie')}
                className={`px-6 py-2 rounded-md font-semibold transition-all duration-300 ${activeTab === 'movie' ? 'bg-red-600 text-white shadow-lg scale-105' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
              >
                Filmler
              </button>
            </div>
          </div>
        </div>
        
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-500 gap-4">
            <span className="text-5xl">🎬</span>
            <p className="text-xl">Bu kategoride gösterilecek içerik bulunamadı.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-8">
            {filteredItems.map((item) => {
              const displayTitle = item.poster_path ? item.title : cleanTitle(item.title);
              
              return (
                <div 
                  key={item.id} 
                  onClick={() => setSelectedItem(item)} 
                  className="bg-gray-800 rounded-xl overflow-hidden shadow-2xl hover:scale-105 transition-transform duration-300 flex flex-col cursor-pointer relative group ring-1 ring-gray-700/50 hover:ring-red-500/50"
                >
                  {item.files && item.files.length > 1 && (
                    <div className="absolute top-3 right-3 bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-md z-10 shadow-lg">
                      {item.files.length} Bölüm
                    </div>
                  )}

                  <div className="aspect-[2/3] relative w-full overflow-hidden bg-gradient-to-br from-gray-800 to-gray-900">
                    {item.poster_path ? (
                      <img src={`https://image.tmdb.org/t/p/w500${item.poster_path}`} alt={item.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]">
                        <span className="text-4xl mb-3 opacity-20">🎞️</span>
                        <span className="text-gray-400 text-sm font-semibold uppercase tracking-widest opacity-50">AFİŞ YOK</span>
                        <span className="text-white font-bold mt-2 truncate w-full" title={displayTitle}>{displayTitle}</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="p-4 flex flex-col justify-between bg-gray-900/90 backdrop-blur-sm absolute bottom-0 w-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 h-24">
                    <h2 className="font-bold text-sm line-clamp-2 text-white mb-1" title={displayTitle}>{displayTitle}</h2>
                    <div className="flex justify-between items-center text-xs font-medium mt-auto">
                      <span className="text-gray-300 bg-gray-800 px-2 py-1 rounded">{item.year || 'Bilinmiyor'}</span>
                      {item.vote_average > 0 && <span className="text-yellow-500 flex items-center gap-1">★ {item.vote_average.toFixed(1)}</span>}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {selectedItem && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-0 md:p-8">
          <div className="bg-gray-900 md:rounded-2xl shadow-2xl w-full h-full md:max-w-[90rem] md:h-[95vh] flex flex-col relative border-0 md:border border-gray-700 overflow-hidden">
            
            <button 
              onClick={() => setSelectedItem(null)}
              className="absolute top-4 right-4 bg-black/50 hover:bg-red-600 text-white rounded-full w-10 h-10 md:w-12 md:h-12 flex items-center justify-center text-xl md:text-2xl transition-all z-20 backdrop-blur-md"
            >
              ✕
            </button>

            <div className="flex flex-col md:flex-row h-full overflow-y-auto">
              
              <div className="w-full md:w-1/3 lg:w-1/4 p-6 bg-gray-900/50 flex flex-col gap-6 border-r border-gray-800">
                <div className="w-3/4 mx-auto md:w-full aspect-[2/3] rounded-xl overflow-hidden shadow-2xl border border-gray-700">
                  {selectedItem.poster_path ? (
                    <img src={`https://image.tmdb.org/t/p/w780${selectedItem.poster_path}`} className="w-full h-full object-cover" alt="Poster" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-gray-800 to-gray-900 flex flex-col items-center justify-center text-gray-500 p-4 text-center">
                      <span className="text-6xl opacity-20 mb-4">🎬</span>
                      <span>Afiş Bulunamadı</span>
                    </div>
                  )}
                </div>

                <div className="bg-gray-800/50 rounded-xl overflow-hidden border border-gray-700 backdrop-blur-sm">
                  <button 
                    onClick={() => setShowFiles(!showFiles)}
                    className="w-full p-4 flex justify-between items-center text-left hover:bg-gray-700/80 transition-colors"
                  >
                    <div>
                      <span className="text-gray-200 font-bold block">Sistem Dosyaları</span>
                      <span className="text-xs text-red-400 font-mono mt-1 block">{selectedItem.files?.length || 0} dosya eşleşti</span>
                    </div>
                    <span className="text-xl text-gray-500">{showFiles ? '▲' : '▼'}</span>
                  </button>
                  
                  {showFiles && selectedItem.files && (
                    <div className="p-4 bg-black/60 border-t border-gray-700 max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600">
                      {selectedItem.files.map((f: any, idx: number) => (
                        <div key={idx} className="text-[10px] md:text-xs font-mono text-gray-400 mb-2 pb-2 border-b border-gray-800 break-all last:border-0 last:mb-0 last:pb-0">
                          {f.name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="w-full md:w-2/3 lg:w-3/4 p-6 md:p-10 flex flex-col">
                <h2 className="text-3xl md:text-5xl font-extrabold mb-4 text-white">
                  {selectedItem.poster_path ? selectedItem.title : cleanTitle(selectedItem.title)}
                </h2>
                
                <div className="flex flex-wrap items-center gap-3 text-sm mb-6 font-medium">
                  <span className="text-gray-300 bg-gray-800 px-3 py-1.5 rounded-md border border-gray-700">{selectedItem.year || 'Yıl Yok'}</span>
                  {selectedItem.vote_average > 0 && (
                    <span className="text-yellow-500 bg-yellow-500/10 px-3 py-1.5 rounded-md flex items-center gap-1 border border-yellow-500/20">
                      ★ IMDB: {selectedItem.vote_average.toFixed(1)}
                    </span>
                  )}
                  <span className="text-red-400 font-bold bg-red-950/30 px-3 py-1.5 rounded-md border border-red-900/50">
                    {selectedItem.type === 'tv' ? 'DİZİ' : 'FİLM'}
                  </span>
                </div>

                {/* YENİ FİLM İZLE BUTONU (Dedektif Modu Açık) */}
                {selectedItem.type === 'movie' && selectedItem.files && selectedItem.files.length > 0 && (
                  <button
                    onClick={() => {
                      const link = getPlayLink(selectedItem.files[0]);
                      if (link) {
                        window.open(link, '_blank');
                      } else {
                        alert("⚠️ HATA: Sistem klasörde dosya olduğunu görüyor ama 'page.tsx' dosyası bu dosyanın linkini ve ID'sini arayüze göndermiyor! Lütfen page.tsx'i kontrol et.");
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold py-3 px-8 rounded-full transition-all duration-300 transform hover:scale-105 shadow-[0_0_20px_rgba(220,38,38,0.4)] mb-8 w-fit"
                  >
                    <span className="text-xl">▶</span> HEMEN İZLE
                  </button>
                )}

                <p className="text-gray-300 mb-10 text-base md:text-lg leading-relaxed max-w-4xl font-light">
                  {details?.overview || selectedItem.overview || 'Bu içerik için özet bilgisi bulunmuyor.'}
                </p>

                {castList.length > 0 && (
                  <div className="mb-10">
                    <h3 className="text-lg font-bold mb-5 text-gray-200 border-b border-gray-800 pb-2 inline-block">Oyuncu Kadrosu</h3>
                    <div className="flex overflow-x-auto space-x-6 pb-4 scrollbar-thin scrollbar-thumb-gray-700">
                      {castList.slice(0, 15).map((actor: any) => {
                        const characterName = actor.character || (actor.roles && actor.roles.length > 0 ? actor.roles[0].character : '');
                        return (
                          <div key={actor.id} className="flex flex-col items-center flex-shrink-0 w-20 md:w-24 group">
                            <div className="w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden mb-3 border-2 border-transparent group-hover:border-red-500 transition-colors">
                              <img 
                                src={actor.profile_path ? `https://image.tmdb.org/t/p/w185${actor.profile_path}` : 'https://via.placeholder.com/150'} 
                                alt={actor.name} 
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <span className="text-[11px] md:text-xs text-center text-gray-300 font-medium leading-tight mb-1">{actor.name}</span>
                            <span className="text-[9px] md:text-[10px] text-center text-gray-500 line-clamp-2">{characterName}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {selectedItem.type === 'tv' && availableSeasons.length > 0 && (
                  <div className="flex-1 flex flex-col min-h-[500px] border-t border-gray-800 pt-8 mt-auto">
                    <h3 className="text-2xl font-bold mb-6 text-white">Bölüm Rehberi</h3>
                    
                    <div className="flex space-x-3 overflow-x-auto mb-6 scrollbar-thin pb-2">
                      {availableSeasons.map((sNum: number) => (
                        <button
                          key={sNum}
                          onClick={() => setSelectedSeason(sNum)}
                          className={`px-5 py-2.5 rounded-lg font-bold whitespace-nowrap transition-all ${selectedSeason === sNum ? 'bg-red-600 text-white shadow-lg' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                        >
                          Sezon {sNum}
                        </button>
                      ))}
                    </div>

                    {selectedSeason !== null && groupedFiles[selectedSeason] && (
                      <div className="flex flex-col md:flex-row gap-6 bg-black/40 rounded-2xl border border-gray-800 overflow-hidden flex-1 shadow-inner">
                        
                        <div className="w-full md:w-1/3 bg-gray-900/80 overflow-y-auto max-h-[400px] md:max-h-[600px] scrollbar-thin scrollbar-thumb-gray-700">
                          {groupedFiles[selectedSeason].sort((a, b) => a.episode - b.episode).map((item: any, idx: number) => {
                            const epData = episodesData[selectedSeason]?.episodes?.find((e: any) => e.episode_number === item.episode);
                            const epNum = item.episode || '?';
                            const epName = epData?.name || `Bölüm ${epNum}`;

                            return (
                              <button
                                key={item.file.id || idx}
                                onClick={() => setSelectedEpisode(epData || { _fallback: true, episode_number: epNum, file: item.file })}
                                className={`w-full text-left p-4 border-b border-gray-800/50 transition-colors flex flex-col gap-1 ${selectedEpisode?.episode_number === item.episode ? 'bg-gray-800 border-l-4 border-l-red-600' : 'hover:bg-gray-800/50 border-l-4 border-l-transparent'}`}
                              >
                                <div className={`font-bold text-sm ${selectedEpisode?.episode_number === item.episode ? 'text-white' : 'text-gray-300'}`}>
                                  {epNum}. Bölüm
                                </div>
                                <div className="text-xs text-gray-500 truncate">{epName}</div>
                              </button>
                            )
                          })}
                        </div>

                        <div className="w-full md:w-2/3 p-6 overflow-y-auto max-h-[400px] md:max-h-[600px] scrollbar-thin scrollbar-thumb-gray-700">
                          {selectedEpisode ? (
                            <div className="animate-fade-in">
                              {selectedEpisode._fallback ? (
                                <div className="flex flex-col items-center justify-center h-64 text-center">
                                  <h4 className="text-3xl font-bold text-white mb-3">{selectedEpisode.episode_number}. Bölüm</h4>
                                  <p className="text-gray-400 mb-6">Detaylı bölüm bilgisi bulunamadı.</p>
                                  
                                  {/* YENİ DİZİ İZLE BUTONU (Fallback Modu) */}
                                  {selectedEpisode.file && (
                                    <button
                                      onClick={() => {
                                        const link = getPlayLink(selectedEpisode.file);
                                        if (link) window.open(link, '_blank');
                                        else alert("⚠️ HATA: 'page.tsx' dosyası bu dosyanın linkini ve ID'sini arayüze göndermiyor!");
                                      }}
                                      className="inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold py-2.5 px-8 rounded-full transition-all duration-300 transform hover:scale-105 shadow-[0_0_15px_rgba(220,38,38,0.4)] mb-6"
                                    >
                                      <span className="text-lg">▶</span> BÖLÜMÜ İZLE
                                    </button>
                                  )}

                                  <div className="text-xs font-mono text-gray-500 bg-gray-800 p-3 rounded-lg max-w-full break-all border border-gray-700">
                                    {selectedEpisode.file?.name}
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div className="w-full h-48 md:h-72 bg-gray-900 rounded-xl mb-6 overflow-hidden relative border border-gray-800">
                                    {selectedEpisode.still_path ? (
                                      <img src={`https://image.tmdb.org/t/p/original${selectedEpisode.still_path}`} className="w-full h-full object-cover" alt="Episode Still" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-gray-700 text-lg bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]">Görsel Yok</div>
                                    )}
                                  </div>
                                  
                                  <h4 className="text-2xl md:text-3xl font-bold text-white mb-3">
                                    <span className="text-red-500 mr-2">{selectedEpisode.episode_number}.</span> 
                                    {selectedEpisode.name}
                                  </h4>
                                  
                                  <div className="flex flex-wrap gap-3 text-xs md:text-sm text-gray-400 mb-6 font-mono bg-gray-800/50 inline-flex px-3 py-1.5 rounded-lg border border-gray-800">
                                    <span>Puan: {selectedEpisode.vote_average?.toFixed(1) || '-'}</span>
                                    <span>•</span>
                                    <span>Tarih: {selectedEpisode.air_date || '-'}</span>
                                    <span>•</span>
                                    <span>Süre: {selectedEpisode.runtime ? `${selectedEpisode.runtime} Dk.` : '-'}</span>
                                  </div>
                                  
                                  <p className="text-gray-300 leading-relaxed text-sm md:text-base mb-6">
                                    {selectedEpisode.overview || 'Bu bölüm için özet bulunmamaktadır.'}
                                  </p>

                                  {/* YENİ DİZİ İZLE BUTONU (Normal Mod) */}
                                  {selectedEpisode.file && (
                                    <button
                                      onClick={() => {
                                        const link = getPlayLink(selectedEpisode.file);
                                        if (link) window.open(link, '_blank');
                                        else alert("⚠️ HATA: 'page.tsx' dosyası bu dosyanın linkini ve ID'sini arayüze göndermiyor!");
                                      }}
                                      className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold py-2.5 px-6 rounded-full transition-all duration-300 transform hover:scale-105 shadow-[0_0_15px_rgba(220,38,38,0.4)] mb-6 w-fit"
                                    >
                                      <span className="text-lg">▶</span> BÖLÜMÜ İZLE
                                    </button>
                                  )}
                                  
                                  <div className="mt-4 border-t border-gray-800 pt-6">
                                    <h5 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">Bu Bölümdeki Konuklar</h5>
                                    {selectedEpisode.guest_stars && selectedEpisode.guest_stars.length > 0 ? (
                                      <div className="flex space-x-4 overflow-x-auto pb-2 scrollbar-thin">
                                        {selectedEpisode.guest_stars.map((actor: any) => (
                                          <div key={actor.id} className="flex items-center gap-3 bg-gray-800/40 rounded-full pr-4 border border-gray-700 shrink-0">
                                            <img src={actor.profile_path ? `https://image.tmdb.org/t/p/w185${actor.profile_path}` : 'https://via.placeholder.com/150'} className="w-10 h-10 rounded-full object-cover" />
                                            <div className="flex flex-col py-1">
                                              <span className="text-xs font-bold text-gray-200 leading-none">{actor.name}</span>
                                              <span className="text-[10px] text-gray-500 mt-1">{actor.character}</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <p className="text-xs text-gray-600 italic">Bilgi girilmemiş.</p>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center justify-center h-full text-gray-600">
                              ← Sol taraftan bir bölüm seçin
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