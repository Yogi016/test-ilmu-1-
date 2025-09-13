import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { StatusBar, Style } from '@capacitor/status-bar';

export const isNative = Capacitor.isNativePlatform();

export async function impactHeavy() {
  if (!isNative) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Heavy });
  } catch {}
}

export async function setStatusBarForTheme(theme: 'light' | 'dark') {
  if (!isNative) return;
  try {
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
  } catch {}
}

export async function shareText(title: string, text: string, url?: string) {
  if (!isNative) return false;
  try {
    await Share.share({ title, text, url });
    return true;
  } catch {
    return false;
  }
}

export async function writeTextFileToDocuments(filename: string, data: string) {
  if (!isNative) return false;
  try {
    await Filesystem.writeFile({
      path: filename,
      data,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return true;
  } catch {
    return false;
  }
}

