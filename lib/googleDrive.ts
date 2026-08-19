import { google } from 'googleapis';
import path from 'path';

// Doğrudan ana dizine koyduğumuz JSON dosyasını gösteriyoruz. Şifre temizleme derdi bitti!
const auth = new google.auth.GoogleAuth({
  keyFile: path.join(process.cwd(), 'google-credentials.json'),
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