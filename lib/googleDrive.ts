import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';

const keyFilePath = path.join(process.cwd(), 'google-credentials.json');
const hasKeyFile = fs.existsSync(keyFilePath);

const auth = new google.auth.GoogleAuth(
  hasKeyFile 
    ? {
        keyFile: keyFilePath,
        scopes: ['https://www.googleapis.com/auth/drive.readonly'],
      }
    : {
        credentials: {
          client_email: process.env.GOOGLE_CLIENT_EMAIL,
          private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        },
        scopes: ['https://www.googleapis.com/auth/drive.readonly'],
      }
);

const drive = google.drive({ version: 'v3', auth });

// TypeScript'in istediği tam güvenli parametre (string, null veya undefined olabilir dedik)
export async function getMoviesFromDrive(folderId?: string | null): Promise<any[]> {
  // Eğer özel bir klasör belirtilmediyse, ana DRIVE_FOLDER_ID'yi kullan
  const targetFolder = folderId || process.env.DRIVE_FOLDER_ID;
  
  if (!targetFolder) return [];
  
  try {
    const response = await drive.files.list({
      q: `'${targetFolder}' in parents and trashed = false`,
      fields: 'files(id, name, mimeType, webViewLink, webContentLink, thumbnailLink)',
      orderBy: 'name',
    });

    const items = response.data.files || [];
    let allFiles: any[] = [];
    
    const folders = items.filter(item => item.mimeType === 'application/vnd.google-apps.folder');
    const files = items.filter(item => item.mimeType !== 'application/vnd.google-apps.folder');
    
    allFiles = [...files];

    if (folders.length > 0) {
      // HATANIN ÇÖZÜLDÜĞÜ YER: ID'nin %100 string olduğunu TypeScript'e garanti ediyoruz
      const subFolderPromises = folders
        .filter(folder => folder.id) // Sadece ID'si olanları al
        .map(folder => getMoviesFromDrive(folder.id as string)); // Garantili gönder
        
      const subFolderResults = await Promise.all(subFolderPromises);
      
      subFolderResults.forEach(subFiles => {
        allFiles = allFiles.concat(subFiles);
      });
    }

    return allFiles;
  } catch (error) {
    console.error('Google Drive bağlantı hatası:', error);
    return [];
  }
}