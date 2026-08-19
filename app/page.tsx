import { getMoviesFromDrive } from '@/lib/googleDrive';
import CatalogUI from './CatalogUI';

// TMDB SÜPER AKILLI ARAMA (Dedektif Şelale Mantığı)
async function fetchMovieData(movieName: string) {
  let cleanName = movieName.replace(/\.(mp4|mkv|avi|mov|wmv|flv|webm)$/i, '');
  
  // DEDEKTİF DEVREDE: Bu bir dizi mi?
  let isTVShow = false;
  const tvShowMatch = cleanName.match(/\b(S\d{2}E\d{2}|S\d{2}|Season\s*\d+|E\d{2})\b/i);
  if (tvShowMatch) {
    isTVShow = true; // S01, Season falan gördük, bu kesin dizi!
    cleanName = cleanName.substring(0, tvShowMatch.index);
  }
  
  cleanName = cleanName.replace(/[()[\]{}]/g, ' ');

  const years = cleanName.match(/\b(19\d{2}|20\d{2})\b/g);
  let year = '';
  if (years) {
    year = years[years.length - 1]; 
    const yearIndex = cleanName.lastIndexOf(year);
    if (yearIndex > 0) cleanName = cleanName.substring(0, yearIndex);
    else cleanName = cleanName.replace(year, ' '); 
  }

  cleanName = cleanName.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[._\-]/g, ' ');
  cleanName = cleanName.replace(/\b(1080p|720p|480p|2160p|BluRay|WEB DL|WEB-DL|WEBRip|HDRip|x264|x265|HEVC|10bit|Dual|Multi|Subs|DDP5\.1|Remastered|AAC|DD5\.1|BONE|DVDRip|XviD|ArenaBG|Eng|Ita|Complete|Set|H264|ETRG|anoXmous|UHD|HDR10|DoVi|IMAX|DC|RESTORED|GERMAN|TRDUAL|Vyndros|PSA|Silence|Ghost|ATVP|HULU|AMZN|VXT|SM737)\b.*/gi, ' ');
  cleanName = cleanName.replace(/\s+/g, ' ').trim();

  const searchTMDB = async (type: 'movie' | 'tv', query: string, searchYear: string | null) => {
    if (!query) return null;
    let url = `https://api.themoviedb.org/3/search/${type}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&query=${encodeURIComponent(query)}&language=tr-TR`;
    if (searchYear) url += type === 'movie' ? `&primary_release_year=${searchYear}` : `&first_air_date_year=${searchYear}`;
    
    const res = await fetch(url);
    const data = await res.json();
    return data.results && data.results.length > 0 ? data.results[0] : null;
  };

  try {
    let result = null;
    
    if (isTVShow) {
      // DİZİ OLDUĞUNA EMİNİZ: Sadece dizilerde (tv) ara!
      if (year) result = await searchTMDB('tv', cleanName, year);
      if (!result) result = await searchTMDB('tv', cleanName, null);
    } else {
      // DİZİ OLDUĞU BELLİ DEĞİL: Klasik Şelale (Önce Film, Sonra Dizi)
      if (year) result = await searchTMDB('movie', cleanName, year);
      if (!result && year) result = await searchTMDB('tv', cleanName, year);
      if (!result) result = await searchTMDB('movie', cleanName, null);
      if (!result) result = await searchTMDB('tv', cleanName, null);
    }

    // Yedek plan (çok uzun isimler için)
    if (!result) {
      const words = cleanName.split(' ');
      if (words.length > 2) {
        const shortName = words.slice(0, 3).join(' ');
        if (isTVShow) {
          result = await searchTMDB('tv', shortName, null);
        } else {
          result = await searchTMDB('tv', shortName, null) || await searchTMDB('movie', shortName, null);
        }
      }
    }

    if (result) {
      return {
        ...result,
        title: result.title || result.name,
        release_date: result.release_date || result.first_air_date
      };
    }
    return null;
  } catch (error) {
    return null;
  }
}

export default async function Home() {
  const files = await getMoviesFromDrive();

  const rawData = await Promise.all(
    files.map(async (file) => {
      const tmdbData = await fetchMovieData(file.name!);
      return { ...file, tmdbData };
    })
  );

  const groupedMap = new Map();

  rawData.forEach((item) => {
    const groupId = item.tmdbData?.id ? String(item.tmdbData.id) : item.name;
    
    let type = 'movie';
    if (item.tmdbData?.media_type === 'tv') type = 'tv';
    else if (item.name?.match(/S\d{2}/i) || item.name?.match(/Season/i)) type = 'tv';
    else if (item.tmdbData?.media_type === 'movie') type = 'movie';

    if (!groupedMap.has(groupId)) {
      groupedMap.set(groupId, {
        id: groupId,
        tmdbId: item.tmdbData?.id || null,
        type: type,
        title: item.tmdbData?.title || item.name,
        year: item.tmdbData?.release_date ? item.tmdbData.release_date.substring(0, 4) : 'Yıl Yok',
        poster_path: item.tmdbData?.poster_path || null,
        vote_average: item.tmdbData?.vote_average || 0,
        overview: item.tmdbData?.overview || 'Bu içerik için özet bulunamadı.',
        files: [], 
      });
    }

    groupedMap.get(groupId).files.push({
      id: item.id,
      name: item.name,
    });
  });

  const finalCatalog = Array.from(groupedMap.values());

  return <CatalogUI items={finalCatalog} />;
}