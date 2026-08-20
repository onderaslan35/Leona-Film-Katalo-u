import { google } from 'googleapis';

// Artık JSON dosyası aramak yok! Direkt Vercel'in kasasından şifreleri okuyoruz.
const auth = new google.auth.GoogleAuth({
  credentials: {
    client_email: process.env.GOOGLE_CLIENT_EMAIL,
    // Vercel'deki gizli \n tuzağını burada parçalayıp temizliyoruz
    private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  },
  scopes: ['https://www.googleapis.com/auth/drive.readonly'],
});

const drive = google.drive({ version: 'v3', auth });

export async function getMoviesFromDrive() {
  try {
    const folderId = process.env.DRIVE_FOLDER_ID;
    
    const response = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'files(id, name, mimeType, webViewLink, webContentLink, thumbnailLink)',
      orderBy: 'name',
    });

    return response.data.files || [];
  } catch (error) {
    console.error('Google Drive bağlantı hatası:', error);
    return [];
  }
}
